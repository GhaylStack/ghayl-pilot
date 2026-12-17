import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const html=readFileSync(new URL('../Ghayl-Pilot.html',import.meta.url),'utf8');
function mount(lang='ar'){
 const nodes=new Map();
 const element=()=>({
  children:[],dataset:{},classList:{toggle(){},add(){},remove(){}},
  append(...items){this.children.push(...items);},
  replaceChildren(...items){this.children=items;},
  setAttribute(name,value){this[name]=value;},focus(){},value:''
 });
 for(const [,id] of html.matchAll(/ id="([^"]+)"/g)){
   assert.ok(!nodes.has(id));nodes.set(id,element());
 }
 const $=id=>nodes.get(id);
 const modes=['preview','guide','sequence','vision','plan'].map(id=>{const b=$(id);b.dataset.mode=id;return b;});
 $('wave').getContext=()=>({scale(){},createLinearGradient(){return {addColorStop(){}};},
   beginPath(){},lineTo(){},stroke(){}});
 $('wave').clientWidth=10;$('wave').clientHeight=60;
 $('form').requestSubmit=()=>$('form').onsubmit({preventDefault(){}});
 const app={document:{getElementById:$,documentElement:element(),createElement:element,addEventListener(){},
                       querySelectorAll:q=>q==='[data-mode]'?modes:[]},
  window:{addEventListener(){}},location:{search:'?lang='+lang},URLSearchParams,Date,clearTimeout,
  fetch(){throw Error('Unexpected network request');}
 };
 const bundle=html.split('<script type="module">')[1].split('</script>')[0];
 runInNewContext(bundle,app,{timeout:2000});
 return $;
}

test('offline app denies network, requires no server or mic, and previews both languages',()=>{
 assert.match(html,/connect-src 'none'/);
 const $=mount();
 assert.equal($('mic').hidden,true);assert.equal($('plan').hidden,true);assert.equal($('vision').hidden,true);
 $('examples').children[1].onclick();
 assert.match($('summary').textContent,/للأسفل/);
 $('lang').onclick();$('guide').onclick();$('examples').children[2].onclick();
 assert.match($('details').textContent,/Ctrl \+ Tab/);assert.equal($('run').hidden,true);
 $('clear').onclick();assert.equal($('list').children.length,0);
});
test('local sequence keeps order and blocks the whole list on bad input',async()=>{
 const $=mount('en');$('sequence').onclick();$('examples').children[0].onclick();
 assert.equal($('steps').children.length,3);$('steps').children[1].onclick();
 assert.equal($('summary').textContent,'Zoom in');assert.equal($('run').hidden,true);
 $('sequence').onclick();$('batch').value='open files\nremove photos';await $('form').requestSubmit();
 assert.equal($('steps').children.length,0);assert.equal($('kind').textContent,'Line 2');
});
test('offline session caps history, excludes typed content and clears on reload',async()=>{
 const $=mount();
 for(let i=0;i<10;i++){$('command').value='type private-data';await $('form').requestSubmit();}
 assert.equal($('list').children.length,8);assert.doesNotMatch(JSON.stringify($('list').children),/private-data/);
 assert.equal(mount()('list').children.length,0);
});
test('official Ghayl mark is embedded in the offline file and the header switches language',()=>{
 const mark=readFileSync(new URL('../site/mark.svg',import.meta.url)).toString('base64');
 assert.ok(html.includes('data:image/svg+xml;base64,'+mark));
 const $=mount();
 assert.equal($('brand').textContent,'غيل بايلوت');
 $('lang').onclick();
 assert.equal($('brand').textContent,'Ghayl Pilot');
});

test('search, edit, change language, and discard a rehearsal locally',()=>{
 const $=mount('en');
 $('sequence').onclick();
 $('search').value='تكبير';$('search').oninput();
 $('entries').children[0].onclick();
 assert.equal($('batch').value,'Zoom in');
 $('search').value='next';$('search').oninput();
 $('entries').children[0].onclick();
 $('steps').children[1].onclick();
 assert.match($('metrics').textContent,/Tab 2.*100%/);
 $('earlier').onclick();
 assert.equal($('batch').value,'Next tab\nZoom in');
 $('lang').onclick();
 assert.match($('metrics').textContent,/التبويب 2/);
 $('removeStep').onclick();
 assert.equal($('batch').value,'Zoom in');
 $('erase').onclick();
 assert.equal($('batch').value,'');
 assert.equal($('practice').hidden,true);
});
