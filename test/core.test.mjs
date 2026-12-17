import test from 'node:test';
import assert from 'node:assert/strict';
import {planCommand} from '../src/core.mjs';
import {makeControl} from '../src/control.mjs';
test('reject unsupported, compound and invalid text without echo',()=>{
 for(const text of ['send email', 'delete all', 'open files\nzoom in','zoom in\u202e',null,{},'x'.repeat(513)]){
  const p=planCommand(text);
  assert.equal(p.status,'blocked'); assert.equal(p.canExecute,false); assert.equal(p.action,null);
 }
});
test('help, stop and typed data are never executed',()=>{
 for(const text of ['help','مساعدة','توقف','stop','type secret','اكتب سر']){
  const p=planCommand(text); assert.equal(p.canExecute,false); assert.notEqual(p.status,'blocked');
  assert.doesNotMatch(JSON.stringify(p.summary),/secret|سر/);
 }
});
test('the default control accepts no actions',async()=>{
 await assert.rejects(makeControl().prepare('open calculator'));
});
test('one consent authorizes one immutable action only',async()=>{
 const actions=[]; const c=makeControl({enabled:true,execute:async a=>actions.push(a)});
 const a=await c.prepare('open calculator'), b=await c.prepare('افتح الملفات');
 await assert.rejects(c.confirm(a.ticket)); assert.equal(actions.length,0);
 await c.confirm(b.ticket); await assert.rejects(c.confirm(b.ticket));
 assert.deepEqual(actions,[{type:'open',target:'files'}]);
});
test('expired, cancelled and unsupported commands never dispatch',async()=>{
 let t=0;const c=makeControl({enabled:true,now:()=>t,wait:async()=>{},capture:async()=>"win",execute:()=>assert.fail()});
 const a=await c.prepare('open files'); t=30000;await assert.rejects(c.confirm(a.ticket),/expired/);
 const b=await c.prepare('zoom out');c.stop();await assert.rejects(c.confirm(b.ticket),/expired/);
 await assert.rejects(c.prepare('type hello'),/unsupported/);
});
test('cancellation during focus delay and overlapping submissions',async()=>{
 let ran=false,finish,n=0;
 const c=makeControl({enabled:true,execute:()=>{ran=true;},capture:async()=>"id",wait:()=>n++===0?Promise.resolve():new Promise(r=>{finish=r;})});
 const a=await c.prepare('next tab'); const task=c.confirm(a.ticket); await assert.rejects(c.prepare('open files'));
 c.stop();finish();await assert.rejects(task);assert.equal(ran,false);
});
test('a chosen target is carried only on the server, never chosen by the browser',async()=>{
 let input;
 const c=makeControl({enabled:true,capture:async()=> 'target-id',wait:async()=>{},execute:async (a,opts)=>{input=opts.target;}});
 const plan=await c.prepare('zoom in');assert.ok(!JSON.stringify(plan).includes('target-id'));
 await c.confirm(plan.ticket);assert.equal(input,'target-id');
});
test('stopping focus capture creates no pending approval',async()=>{
 let finish;
 const c=makeControl({enabled:true,capture:async()=> 'window',wait:()=>new Promise(r=>finish=r)});
 const result=c.prepare('next tab'); c.stop();finish();
 await assert.rejects(result,{name:'AbortError'});
 await assert.rejects(c.confirm(undefined));
});

test('100 synthetic stops across capture, approval, focus delay and dispatch',async()=>{
 for(let i=0;i<100;i++){
   const stage=i%4;
   let release, calls=0, delays=0;
   const block=()=>new Promise(resolve=>{release=resolve;});
   const control=makeControl({enabled:true,capture:async()=>'target',
     wait:async()=>{if(delays++===0?stage===0:stage===2)await block();},
     execute:async()=>{calls++;await block();}
   });
   const pending=control.prepare('zoom in');
   let task=pending;
   if(stage!==0){
     const {ticket}=await pending;
     if(stage===1){
       control.disable();
       await assert.rejects(control.confirm(ticket));
     }else{
       task=control.confirm(ticket);
       await new Promise(resolve=>setImmediate(resolve));
     }
   }
   control.disable();
   if(stage!==1){
     release();
     await assert.rejects(task,{name:'AbortError'});
   }
   await assert.rejects(control.prepare('open files'));
   assert.equal(calls,stage===3?1:0);
 }
});
