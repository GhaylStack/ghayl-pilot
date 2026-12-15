import {readFile,writeFile} from 'node:fs/promises';
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const [html,css,...parts]=await Promise.all(['web/index.html','web/style.css','src/commands.mjs','src/core.mjs','src/sequence.mjs','web/ui.mjs'].map(read));
const js=parts.join('\n').replace(/^import .+;$/gm,'').replace(/^export /gm,'').replace(/^const token=.+$/m,"const token='';");
const icon=async name=>'data:image/svg+xml;base64,'+Buffer.from(await read('site/'+name+'.svg')).toString('base64');
const offline=html.replace('"/mark.svg"','"'+await icon('mark')+'"').replace('"/favicon.svg"','"'+await icon('favicon')+'"').replace('<meta charset="utf-8">',`<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; connect-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; form-action 'none'; base-uri 'none'">`).replace('<link rel="stylesheet" href="/style.css">',()=>'<style>'+css+'</style>')
 .replace('<script type="module" src="/ui.mjs"></script>',()=>'<script type="module">'+js+'</script>');
await writeFile(new URL('../Ghayl-Pilot.html',import.meta.url),offline);
