import {randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {planCommand} from './core.mjs';
import {executeWindows,captureWindowsTarget} from './windows.mjs';
import {executeUnix,captureUnixTarget} from './unix.mjs';

const windows=process.platform==='win32';
export function makeControl({enabled=false, execute=windows?executeWindows:executeUnix,
  capture=windows?captureWindowsTarget:captureUnixTarget,now=Date.now,wait=delay,ttl=30000}={}) {
  let pending=null, running=null;
  return {
    async prepare(text) {
      if(!enabled || running) throw Error('unavailable');
      pending=null;
      const plan=planCommand(text);
      if(!plan.canExecute) throw Error('unsupported');
      const action=Object.freeze({...plan.action});
      let target;
      if(action.type!=='open'){
        running=new AbortController();
        const signal=running.signal;
        try{
          await wait(4000,undefined,{signal});
          signal.throwIfAborted();
          target=await capture({signal});
          signal.throwIfAborted();
          if(!target)throw Error('target');
        }finally{running=null;}
      }
      const ticket=randomUUID();
      pending={ticket,action,target,expires:now()+ttl};
      return {ticket,summary:plan.summary};
    },
    async confirm(ticket) {
      if(!enabled || running || !pending || pending.ticket!==ticket || now()>=pending.expires) throw Error('expired');
      const {action,target}=pending;
      pending=null;
      running=new AbortController();
      const signal=running.signal;
      try {
        if(action.type!=='open') await wait(4000,undefined,{signal});
        signal.throwIfAborted();
        const result=await execute(action,{signal,target});
        signal.throwIfAborted();
        if(action.type==='open' && result?.foreground===true)return {sent:true,foreground:true};
        return {sent:true};
      } finally {running=null;}
    },
    disable(){enabled=false;pending=null;running?.abort();},
    stop(){pending=null;running?.abort();}
  };
}
