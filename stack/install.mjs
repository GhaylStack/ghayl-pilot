/** Install the local-only Pilot feature in a GhaylStack Dashboard source tree. */
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const source = fileURLToPath(new URL('../', import.meta.url));
function insert(text, anchor, add, after = false) {
  if (text.includes(add)) return text;
  if (text.split(anchor).length !== 2) throw Error('Unrecognized Dashboard source. Check out GhaylStack v1.1.0.');
  return text.replace(anchor, () => after ? anchor + add : add + anchor);
}

export function install(directory, check = false) {
  const base = realpathSync(directory);
  const files = new Map();
  function target(file) {
    let p = base;
    for (const segment of ('clients/dashboard/'+file).split('/')) {
      p = join(p, segment);
      if (lstatSync(p,{throwIfNoEntry:false})?.isSymbolicLink()) throw Error('Refusing link: '+file);
    }
    return p;
  }
  const read = path => readFileSync(path, 'utf8').replaceAll('\r\n','\n');
  const parse = text => JSON.parse(text.replace(/^\uFEFF/, ''));
  if (parse(read(target('package.json'))).name !== '@ghaylstack/dashboard') {
    throw Error('Expected the GhaylStack source root with clients/dashboard.');
  }
  function plan(file, change) {
    const path = target(file);
    const before = existsSync(path) ? readFileSync(path,'utf8') : null;
    const normalized = before?.replaceAll('\r\n','\n');
    if (typeof change === 'function' && before === null) throw Error('Missing file: '+file);
    const text = typeof change === 'function' ? change(normalized) : change;
    if (text === normalized) return;
    if (typeof change !== 'function' && before !== null) throw Error('Refusing to overwrite: '+file);
    files.set(path, {before, after:before?.includes('\r\n')?text.replaceAll('\n','\r\n'):text});
  }

  plan('src/routes.tsx', text => {
    const lazy = 'const PilotPage = lazyNamed(() => import("@/pages/pilot/page"), "PilotPage");\n';
    const entry = '\n          { path: "pilot", element: withSuspense(<PilotPage />) },';
    const anchor = '{ index: true, element: withSuspense(<OverviewPage />) },';
    if (!/element: <ProtectedRoute \/>[\s\S]*element: <AppShell \/>/.test(text.split(anchor)[0]) ||
        (/\bpath\s*:\s*['"]\/?pilot\/?['"]/.test(text.replace(entry,'')))) throw Error('Check protected /pilot route.');
    return insert(insert(text,'const OverviewPage = lazyNamed(',lazy),anchor,entry,true);
  });
  plan('src/components/layout/nav-data.ts', text => {
    const row = '\n  { to: "/pilot", labelKey: "nav.pilot", icon: Compass, perm: "Permissions.Dashboard.View" },';
    if (/\bto\s*:\s*['"]\/pilot\/?['"]/.test(text.replace(row,''))) throw Error('Navigation conflict.');
    return insert(insert(text,'  CreditCard,','  Compass,\n'),'  { to: "/", labelKey: "nav.overview", icon: LayoutDashboard },',row,true);
  });
  for (const locale of ['ar-OM','en-US']) {
    const labels = JSON.parse(read(join(source,'stack',locale+'.json')));
    plan('src/locales/'+locale+'/common.json', text => {
      const existing = parse(text);
      const add = {};
      for (const [k, v] of Object.entries(labels)) {
        if (Object.hasOwn(existing,k)) {
          if (existing[k] !== v) throw Error('Translation conflict: '+k);
        } else add[k] = v;
      }
      if (!Object.keys(add).length) return text;
      const sep = Object.keys(existing).length ? ',\n' : '\n';
      const next = text.trimEnd().slice(0,-1).trimEnd()+sep+JSON.stringify(add,null,2).slice(2)+'\n';
      parse(next);
      return next;
    });
  }
  for (const f of ['commands.mjs','core.mjs','sequence.mjs','sequence.d.mts','page.tsx']) {
    plan('src/pages/pilot/'+f, read(join(source, f.endsWith('.mjs')?'src':'stack', f)));
  }
  plan('tests/pilot/pilot.spec.ts',read(join(source,'stack','pilot.spec.ts')));
  const saved = [];
  if (!check) {
    try {
      for (const [path, {before, after}] of files) {
        mkdirSync(dirname(path),{recursive:true});
        if ((existsSync(path) ? readFileSync(path,'utf8') : null) !== before) throw Error('File changed: '+path);
        saved.push([path,before]);
        writeFileSync(path,after);
      }
    } catch (error) {
      for (const [path, previous] of saved.reverse()) {
        if (previous === null) rmSync(path,{force:true}); else writeFileSync(path,previous);
      }
      throw error;
    }
  }
  return [...files.keys()].map(p=>relative(base,p).split(sep).join('/'));
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  try {
    const [dir, flag, extra] = process.argv.slice(2);
    if (!dir || (flag && flag !== '--check') || extra) throw Error('Usage: node stack/install.mjs ../ghaylstack [--check]');
    const list = install(dir,flag==='--check');
    console.log(flag?'Preview · no writes':'Ghayl Pilot · /pilot',list.length,'files',list.join('\n'));
  } catch (error) { console.error(error.message); process.exitCode=1; }
}
