import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { install } from '../stack/install.mjs';
import { previewSequence } from '../src/sequence.mjs';

const routes = 'src/routes.tsx';
const nav = 'src/components/layout/nav-data.ts';
const arabic = 'src/locales/ar-OM/common.json';
const english = 'src/locales/en-US/common.json';
const feature = 'src/pages/pilot/';
const spec = 'tests/pilot/pilot.spec.ts';
const copies = {
  'commands.mjs': 'src/commands.mjs',
  'core.mjs': 'src/core.mjs',
  'sequence.mjs': 'src/sequence.mjs',
  'sequence.d.mts': 'stack/sequence.d.mts',
  'page.tsx': 'stack/page.tsx',
};
const installer = fileURLToPath(new URL('../stack/install.mjs', import.meta.url));
const local = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const json = text => JSON.parse(text.replace(/^\uFEFF/u, ''));

// Snapshot directory names too, so even mkdir during a dry run is visible.
function snapshot(directory) {
  const tree = {};
  for (const item of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, item.name);
    if (item.isSymbolicLink()) tree[item.name] = { link: readlinkSync(path) };
    else tree[item.name] = item.isDirectory() ? snapshot(path) : readFileSync(path).toString('base64');
  }
  return tree;
}

// Deliberately small Dashboard source fixtures. No external checkout or npm install.
function dashboard(t, { bom = '', eol = '\n' } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'Ghayl Pilot '));
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 3 }));
  const path = name => join(root, 'clients', 'dashboard', name);
  const read = name => readFileSync(path(name), 'utf8');
  function write(name, value) {
    mkdirSync(dirname(path(name)), { recursive: true });
    writeFileSync(path(name), bom + value.replaceAll('\n', eol));
  }
  write('package.json', '{"name":"@ghaylstack/dashboard","private":true}\n');
  write(routes, [
    'const OverviewPage = lazyNamed(() => import("@/pages/overview/page"), "OverviewPage");',
    'export const routes = [',
    '  { path: "login", element: <LoginPage /> },',
    '  {',
    '    element: <ProtectedRoute />,',
    '    children: [',
    '      {',
    '        element: <AppShell />,',
    '        children: [',
    '          { index: true, element: withSuspense(<OverviewPage />) },',
    '        ],',
    '      },',
    '    ],',
    '  },',
    '];',
    '',
  ].join('\n'));
  write(nav, [
    'import {',
    '  CreditCard,',
    '  LayoutDashboard,',
    '} from "lucide-react";',
    'export const items = [',
    '  { to: "/", labelKey: "nav.overview", icon: LayoutDashboard },',
    '];',
    '',
  ].join('\n'));
  write(arabic, '{\n  "brand.dashboard": "لوحة التحكم",\n  "nav.overview": "نظرة عامة"\n}\n');
  write(english, '{\n  "brand.dashboard": "Dashboard",\n  "nav.overview": "Overview"\n}\n');
  return { root, path, read, write };
}

test('Dashboard --check reports changed paths without creating files or directories', t => {
  const { root } = dashboard(t);
  const before = snapshot(root);
  const preview = install(root, true);
  assert.deepEqual(preview.sort(), [routes, nav, arabic, english, spec, ...Object.keys(copies).map(f => feature + f)]
    .map(f => 'clients/dashboard/' + f).sort());
  const cli = spawnSync(process.execPath, [installer, root, '--check'], { encoding: 'utf8', timeout: 15000 });
  assert.equal(cli.status, 0, cli.stderr || cli.error?.message);
  for (const name of preview) assert.ok(cli.stdout.includes(name), name);
  assert.deepEqual(snapshot(root), before);
  assert.deepEqual(install(root).sort(), preview);
  const after = snapshot(root);
  assert.deepEqual(install(root, true), []);
  assert.deepEqual(install(root), []);
  assert.deepEqual(snapshot(root), after);
});

test('Dashboard installation keeps Pilot in the protected shell and permission-gated navigation', t => {
  const { root, read } = dashboard(t);
  install(root);
  const route = read(routes);
  assert.match(route, /const PilotPage = lazyNamed\(\(\) => import\("@\/pages\/pilot\/page"\), "PilotPage"\);/);
  assert.equal(route.split('path: "pilot"').length, 2);
  assert.match(route, /<ProtectedRoute \/>[\s\S]*<AppShell \/>[\s\S]*<OverviewPage \/>\) },\s*{ path: "pilot", element: withSuspense\(<PilotPage \/>\) }/);
  assert.match(read(nav), /import {\s*Compass,\s*CreditCard,/);
  assert.match(read(nav), /to: "\/pilot", labelKey: "nav\.pilot", icon: Compass, perm: "Permissions\.Dashboard\.View"/);
  assert.match(read(feature + 'page.tsx'), /permissions\.includes\("Permissions\.Dashboard\.View"\)/);
});

test('Dashboard copy runs the original local preview logic without a backend', async t => {
  const { root, path, read } = dashboard(t);
  install(root);
  for (const [name, source] of Object.entries(copies)) {
    assert.equal(read(feature + name).replaceAll('\r\n', '\n'), local(source));
  }
  assert.equal(read(spec).replaceAll('\r\n', '\n'), local('stack/pilot.spec.ts'));
  const copy = await import(pathToFileURL(path(feature + 'sequence.mjs')).href);
  for (const text of ['Open browser\nكبّر الصفحة\nنزّل شوي', 'open files\r\nnext tab', 'stop', 'zoom in\nاكتب سرّي', 'open files and zoom in']) {
    assert.deepEqual(copy.previewSequence(text), previewSequence(text));
  }
});

test('Dashboard locales keep original keys, translated samples and identical placeholders', t => {
  const { root, read } = dashboard(t);
  const ar = json(local('stack/ar-OM.json'));
  const en = json(local('stack/en-US.json'));
  assert.deepEqual(Object.keys(ar).sort(), Object.keys(en).sort());
  for (const key of Object.keys(ar)) {
    assert.match(ar[key], /\p{Script=Arabic}/u, key);
    assert.match(en[key], /[A-Za-z]/u, key);
    assert.deepEqual(ar[key].match(/{{[^}]+}}/g), en[key].match(/{{[^}]+}}/g), key);
  }
  const initialAr = json(read(arabic)), initialEn = json(read(english));
  install(root);
  assert.deepEqual(json(read(arabic)), { ...initialAr, ...ar });
  assert.deepEqual(json(read(english)), { ...initialEn, ...en });
  const page = read(feature + 'page.tsx');
  for (const [, key] of page.matchAll(/"((?:pilot\.[\w]+|nav\.pilot))"/g)) assert.ok(Object.hasOwn(ar, key), key);
  for (const key of ['pilot.sampleRead', 'pilot.sampleFiles', 'pilot.sampleTabs', 'pilot.placeholder']) {
    const expected = previewSequence(en[key]), translated = previewSequence(ar[key]);
    assert.equal(expected.status, 'ready', key);
    assert.equal(translated.status, 'ready', key);
    assert.deepEqual(translated.steps.map(s => s.plan.action), expected.steps.map(s => s.plan.action), key);
  }
});

for (const bom of ['', '\uFEFF']) {
  test('Dashboard preserves CRLF' + (bom ? ' and UTF-8 BOM' : '') + ' on existing source files', t => {
    const { root, read } = dashboard(t, { bom, eol: '\r\n' });
    const pkg = read('package.json');
    install(root);
    for (const name of [routes, nav, arabic, english]) {
      const value = read(name);
      assert.equal(value.startsWith('\uFEFF'), Boolean(bom), name);
      assert.ok(value.includes('\r\n'), name);
      assert.doesNotMatch(value.replaceAll('\r\n', ''), /[\r\n]/, name);
    }
    assert.equal(json(read(arabic))['nav.overview'], 'نظرة عامة');
    assert.equal(json(read(english))['nav.pilot'], 'Ghayl Pilot');
    assert.equal(read('package.json'), pkg);
    assert.deepEqual(install(root), []);
  });
}

for (const [description, file, change] of [
  ['another package', 'package.json', () => '{"name":"other"}\n'],
  ['missing auth boundary', routes, text => text.replace('ProtectedRoute', 'PublicRoute')],
  ['different shell', routes, text => text.replace('AppShell', 'AnotherShell')],
  ['occupied route', routes, text => text.replace('path: "login"', 'path: "pilot"')],
  ['occupied navigation link', nav, text => text.replace('to: "/"', 'to: "/pilot"')],
  ['missing icon anchor', nav, text => text.replace('CreditCard', 'OtherIcon')],
  ['existing translation', english, () => '{"nav.pilot":"Keep custom wording"}\n'],
  ['malformed locale JSON', arabic, () => '{invalid:\n'],
  ['edited local parser', feature + 'commands.mjs', () => '// custom parser\n'],
  ['existing feature test', spec, () => '// customer-owned spec\n'],
]) {
  test('Dashboard refuses ' + description + ' without modifying any original', t => {
    const { root, read, write } = dashboard(t);
    write(file, change(file.startsWith(feature) || file === spec ? '' : read(file)));
    const before = snapshot(root);
    for (const check of [true, false]) {
      assert.throws(() => install(root, check));
      assert.deepEqual(snapshot(root), before);
    }
  });
}

test('Dashboard fills empty locale objects and reuses identical existing keys', t => {
  const { root, write, read } = dashboard(t, { bom: '\uFEFF', eol: '\r\n' });
  write(arabic, '{}\n');
  write(english, '{\n  "nav.pilot": "Ghayl Pilot"\n}\n');
  install(root);
  assert.deepEqual(json(read(arabic)), json(local('stack/ar-OM.json')));
  assert.deepEqual(json(read(english)), json(local('stack/en-US.json')));
  assert.equal(read(english).split('"nav.pilot"').length, 2);
  assert.deepEqual(install(root), []);
});

test('Dashboard refuses a linked destination without touching its target', t => {
  const { root, path } = dashboard(t);
  const outside = join(root, 'another-project');
  mkdirSync(outside);
  symlinkSync(outside, path('src/pages'), process.platform === 'win32' ? 'junction' : 'dir');
  const before = snapshot(root);
  assert.throws(() => install(root), /Refusing link/);
  assert.deepEqual(readdirSync(outside), []);
  assert.deepEqual(snapshot(root), before);
});
