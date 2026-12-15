import {createInterface} from 'node:readline/promises';
import {planCommand} from './core.mjs';
import {makeControl} from './control.mjs';
const args=process.argv.slice(2);
const live=args[0]==='--execute';
if(live)args.shift();
const text=args.join(' ');
const plan=planCommand(text);
const lang=/\p{Script=Arabic}/u.test(text)?'ar':'en';
const msg=(ar,en)=> lang==='ar'?ar:en;
console.log(plan.summary[lang]);
if(plan.status==='blocked') process.exitCode=2;
if(live && plan.canExecute){
  if(!process.stdin.isTTY || !process.stdout.isTTY) {
    console.error('An interactive terminal is required.'); process.exitCode=2;
  } else {
    const control=makeControl({enabled:true});

    const rl=createInterface({input:process.stdin, output:process.stdout});
    const cancel=()=>{control.stop();rl.close();};
    rl.once('SIGINT',cancel);
    process.once('SIGINT',cancel);
    try{
      if(plan.action.type!=='open')console.log(msg('اختر النافذة المطلوبة خلال ٤ ثوانٍ، ثم ارجع هنا للموافقة.','Focus the target within 4 seconds, then return here to approve.'));
      const {ticket}=await control.prepare(text);
      const answer=await rl.question(msg('للتنفيذ مرة واحدة اكتب YES ثم اضغط إدخال. ','Type YES to run once. '));
      rl.close();
      if(answer==='YES'){
        if(plan.action.type!=='open')console.log(msg('انتقل إلى النافذة المطلوبة خلال ٤ ثوانٍ. للإلغاء اضغط Ctrl+C هنا.','Focus the target within 4 seconds. Ctrl+C here cancels.'));
        await control.confirm(ticket);
        console.log(msg('أُرسل الأمر إلى النظام.','Dispatched to the operating system.'));
      } else console.log(msg('أُلغي الطلب.','Cancelled.'));
    }catch{console.error(msg('توقف الأمر أو تعذّر إرساله.','Stopped or unable to dispatch.'));process.exitCode=1;}
    finally{rl.close();process.off('SIGINT',cancel);}
  }
} else if(live && !plan.canExecute){process.exitCode=2;}
