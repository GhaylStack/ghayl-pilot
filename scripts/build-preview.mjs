import {readFile,writeFile} from 'node:fs/promises';
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const [html,css,...parts]=await Promise.all(['web/index.html','web/style.css','src/commands.mjs','src/core.mjs','web/ui.mjs'].map(read));
const js=parts.join('\n').replace(/^import .+;$/gm,'').replace(/^export /gm,'').replace(/^const token=.+$/m,"const token='';");
const offline=html.replace('<link rel="stylesheet" href="/style.css">',()=>'<style>'+css+'</style>')
 .replace('<script type="module" src="/ui.mjs"></script>',()=>'<script type="module">'+js+'</script>');
await writeFile(new URL('../Ghayl-Pilot-Preview.html',import.meta.url),offline);
