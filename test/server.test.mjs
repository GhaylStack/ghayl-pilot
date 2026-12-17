import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startPilot} from '../src/server.mjs';
async function setup(t,opts){
 const app=await startPilot({capture:async()=>"opaque",wait:async()=>{},...opts});t.after(()=>app.stop());
 const post=(path,data={},headers={})=>fetch(app.origin+'/api/'+path,{method:'POST',body:JSON.stringify(data),
   headers:{'Content-Type':'application/json',Origin:app.origin,Authorization:'Bearer '+app.token,...headers}});
 return {post,origin:app.origin};
}
test('only static assets served, private API requires origin and secret',async t=>{
 const {post,origin}=await setup(t);
 const index=await fetch(origin);
 assert.equal(index.status,200);assert.match(index.headers.get('content-security-policy'),/frame-ancestors 'none'/);
 assert.equal((await fetch(origin+'/windows.ps1')).status,404);
 assert.equal((await post('status',{}, {Origin:'https://example.com'})).status,403);
 assert.equal((await post('status',{}, {Authorization:'Bearer test'})).status,403);
 assert.equal((await post('prepare',{text:'open files'})).status,400);
 assert.equal((await post('status').then(r=>r.json())).enabled,false);
});
test('audio and visual guidance return text only, no dispatch',async t=>{
 const actions=[];
 const {post}=await setup(t,{enabled:true,execute:async a=>actions.push(a),
  transcribe:async()=> 'open browser', inspect:async()=> 'open files'});
 for(const route of ['voice','vision']){
  const r=await post(route,{bytes:'AA==',lang:'ar',question:'what?'});
  assert.match((await r.json()).text,/open/);
 }
 assert.deepEqual(actions,[]);
});
test('OS operation requires approval, ignores action substitution and blocks replay',async t=>{
 const actions=[];const {post}=await setup(t,{enabled:true,execute:async a=>actions.push(a)});
 const {ticket}=await post('prepare',{text:'افتح الحاسبة'}).then(r=>r.json());
 assert.ok(ticket);assert.equal(actions.length,0);
 assert.equal((await post('confirm',{ticket,action:{type:'open',target:'browser'}})).status,200);
 assert.equal((await post('confirm',{ticket})).status,400);
 assert.deepEqual(actions,[{type:'open',target:'calculator'}]);
});
test('stop invalidates outstanding approval',async t=>{
 const {post}=await setup(t,{enabled:true,execute:async()=>assert.fail()});
 const {ticket}=await post('prepare',{text:'zoom in'}).then(r=>r.json());
 await post('stop');assert.equal((await post('confirm',{ticket})).status,400);
});
test('planner offers steps without creating a consent ticket',async t=>{
 const actions=[];
 const {post}=await setup(t,{enabled:true,execute:async a=>actions.push(a),planner:async()=>['open files','zoom in']});
 const r=await post('plan',{text:'open files then zoom in',lang:'en'});
 assert.deepEqual(await r.json(),{steps:['open files','zoom in']});
 assert.equal((await post('confirm',{ticket:'open files'})).status,400);
 assert.deepEqual(actions,[]);
});

test('a missing or lost shortcut leaves the server in preview and invalidates consent',async t=>{
 for(const unavailable of [true,false]){
   let stop;
   const {post}=await setup(t,{enabled:true,execute:()=>assert.fail(),watchStop:async halt=>{
     if(unavailable)throw Error('busy');
     stop=halt;
     return ()=>{};
   }});
   let ticket;
   if(!unavailable){
     assert.equal((await post('status').then(r=>r.json())).shortcut,true);
     ({ticket}=await post('prepare',{text:'افتح الملفات'}).then(r=>r.json()));
     stop();
   }
   const status=await post('status').then(r=>r.json());
   assert.equal(status.halted,true);
   assert.equal(status.enabled,false);
   assert.equal((await post('confirm',{ticket})).status,409);
   assert.equal((await post('prepare',{text:'open files'})).status,409);
 }
});
test('only an app observation flag is reported after an approved launch',async t=>{
 const {post}=await setup(t,{enabled:true,execute:async()=>({foreground:true,private:'hidden'})});
 const {ticket}=await post('prepare',{text:'open files'}).then(r=>r.json());
 assert.deepEqual(await post('confirm',{ticket}).then(r=>r.json()),{sent:true,foreground:true});
});
