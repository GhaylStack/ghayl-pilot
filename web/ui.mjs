import {planCommand} from './core.mjs';
import {previewSequence} from './sequence.mjs';
const $=id=>document.getElementById(id);
const token=location.protocol==='http:' && location.hostname==='127.0.0.1'?location.hash.slice(1):'';
let lang=new URLSearchParams(location.search).get('lang')==='en'?'en':'ar',mode='preview',enabled=false,connected=false,platform='',logs=[],busy=false,serial=0,recorder=null,active=null;
const tr=(a,b)=>lang==='ar'?a:b;
const label=(id,a,b)=>$(id).textContent=tr(a,b);
const setMode=value=>{mode=value;reset();$('steps').hidden=true;$('command').value='';render();};
async function request(op,body={},signal){
  if(!token)throw Error();
  const res=await fetch('/api/'+op,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(body),signal});
  if(!res.ok)throw Error();
  return res.json();
}
function draw(){
 const c=$('wave'),g=c.getContext('2d'),w=c.clientWidth,h=c.clientHeight;
 c.width=w*2;c.height=h*2;g.scale(2,2);
 const fill=g.createLinearGradient(0,0,w*.5,0);
 fill.addColorStop(0,'#147bd08c');fill.addColorStop(.21,'#55f8cd');fill.addColorStop(.56,'#36becb');fill.addColorStop(1,'#0eabcd00');
 g.strokeStyle=fill;g.lineWidth=1;
 for(let j=0;j<34;j++){
   g.beginPath();
   for(let x=0;x<w*.5;x+=1){
     const u=x/(w*.5),v=j/33;
     const y=h*.52+h*.3*Math.sin(9*u+v*2.7)*Math.sin(u*3.6+.2)+h*.085*Math.cos(u*12-v*2);
     g.lineTo(x,y);
   }g.globalAlpha=.35+Math.sin(j*.11)*.5;g.stroke();
 }
}
function render(){
 document.documentElement.lang=lang;document.documentElement.dir=tr('rtl','ltr');
 label('brand','غيل بايلوت','Ghayl Pilot');
 document.title=tr('غيل بايلوت · غيل ستاك','Ghayl Pilot · GhaylStack');
 label('lang','English','العربية');
 $('theme').setAttribute('aria-label',tr('تبديل المظهر','Switch theme'));
 label('state',enabled?'تحكّم تجريبي بموافقتك':connected?'جلسة محلية':'معاينة الأوامر محليًا',enabled?'Experimental control':connected?'Local session':'Offline command preview');
 label('hero',mode==='vision'?'اسأل عن صورة':mode==='guide'?'كيف أنفّذ الأمر؟':'ما الذي تريد تنفيذه؟',mode==='vision'?'Ask about an image':mode==='guide'?'How do I do this?':'What would you like to do?');
 label('subtitle',mode==='vision'?'اختر لقطة شاشة للحصول على إرشادات.':'جرّب أمرًا بالعربية أو الإنجليزية.',mode==='vision'?'Select a screenshot for guidance.':'Try a command in Arabic or English.');
 label('preview','الأوامر','Commands');label('guide','الإرشاد','Guide');label('vision','تحليل صورة','Image help');
 const batch=mode==='sequence';
 label('sequence','خطوات','Steps');
 $('batch').hidden=!batch;$('batch').required=batch;
 $('command').hidden=batch;$('command').required=!batch;
 $('batch').placeholder=tr('افتح المتصفح\nكبّر الصفحة\nنزّل شوي','Open browser\nZoom in\nScroll down a bit');
 $('batch').setAttribute('aria-label',tr('اكتب أمرًا واحدًا في كل سطر','Enter one command on each line'));
 $('vision').hidden=!connected;$('plan').hidden=!connected;label('plan','اقتراح ذكي','AI plan');
 for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
 $('attachment').hidden=mode!=='vision';$('mic').hidden=!connected||mode==='vision';
 label('filelabel','لقطة PNG حتى ٣ ميجابايت','PNG screenshot up to 3 MB');
 $('mic').title=tr('تسجيل صوت محلي حتى ٢٥ ثانية','Record locally for up to 25 seconds');
 $('mic').setAttribute('aria-label',$('mic').title);
 $('command').placeholder=mode==='vision'?tr('أين زر البحث؟','Where is the search button?'):tr('مثلاً، افتح التنزيلات','Try “open downloads”');
 $('command').setAttribute('aria-label',tr('اكتب طلبك','Enter your request'));
 $('command').maxLength=mode==='vision'?500:512;
 $('submit').textContent=mode==='vision'?tr('اسأل','Ask'):mode==='preview'?tr('معاينة','Preview'):tr('اشرح','Explain');
 $('examples').replaceChildren();
 const examples=mode==='vision'?tr(['أين زر البحث؟','اشرح هذه الشاشة'],['Where is search?','Explain this screen']):tr(['افتح الحاسبة','نزّل شوي','التبويب التالي','كبّر الصفحة'],['Open calculator','Scroll down a bit','Next tab','Zoom in']);
 for(const text of examples){
   const btn=document.createElement('button');btn.textContent=text;
   btn.onclick=()=>{reset();$('command').value=text;if(mode!=='vision')$('form').requestSubmit();else $('command').focus();};
   $('examples').append(btn);
 }
 $('notice').textContent=mode==='vision'?tr('تُرسل الصورة عند الطلب إلى Ollama المحلي للإرشاد فقط.','Your chosen image goes to local Ollama for guidance only.'):
   mode==='guide'?tr('يشرح هذا الوضع الخطوة من دون تنفيذها.','Guide explains each step without taking action.'):
   enabled?tr('راجع الإجراء قبل الموافقة. يمكنك الإلغاء بزر Esc من هذه الصفحة.','Review before approving. Esc cancels while this page has focus.'):
   connected?tr('المعاينة فقط. يتطلب الميكروفون خادم Whisper محليًا.','Preview only. Voice needs a local Whisper server.'):
   tr('تجرّب هنا فهم الأوامر فقط. لا تصل هذه الصفحة إلى جهازك أو ميكروفونك.','This preview only interprets commands. It has no desktop or microphone access.');
 if(batch){
   label('hero','راجع الخطوات','Review a sequence');
   label('subtitle','من أمر واحد إلى خمسة، كل أمر في سطر.','Enter up to five commands, one per line.');
   label('submit','راجع','Review');
   label('notice','تُفحص الخطوات محليًا. لا يُنفّذ أي أمر تلقائيًا.','All steps are checked locally. Nothing runs automatically.');
   $('mic').hidden=true;$('examples').replaceChildren();
   const samples=tr([['تصفّح وقراءة','افتح المتصفح\nكبّر الصفحة\nنزّل شوي'],['راجع الملفات','افتح الملفات\nافتح التنزيلات']],
     [['Browse and read','Open browser\nZoom in\nScroll down a bit'],['Review files','Open files\nOpen downloads']]);
   for(const [title,steps] of samples){
    const btn=document.createElement('button');btn.textContent=title;
    btn.onclick=()=>{$('batch').value=steps;$('form').requestSubmit();};
    $('examples').append(btn);
   }
 }
 if(mode==='plan'){
   label('hero','خطّط لمهمة','Plan a task');
   label('subtitle','راجع كل خطوة واختر ما تريد تجربته.','Review each step and choose one to try.');
   label('submit','خطّط','Plan');
   $('mic').hidden=true;
   $('examples').replaceChildren();
   $('command').placeholder=tr('افتح المتصفح ثم كبّر الصفحة','Open browser, then zoom in');
   label('notice','يحتاج التخطيط إلى نموذج Ollama محلي. لا تُنفَّذ الخطوات تلقائيًا.','Requires local Ollama. Steps never run automatically.');
 }
 label('history','سجل الجلسة','Session history');label('clear','مسح السجل','Clear history');
 label('empty','ستظهر هنا الأوامر التي تراجعها خلال هذه الجلسة.','Commands you review appear here during this session.');
 label('foot','غيل ستاك  ·  غيل بايلوت 1.1.0 · يُمسح السجل عند إعادة تحميل الصفحة.','GhaylStack  ·  Ghayl Pilot 1.1.0 · History clears on reload.');
 label('cancel','إلغاء','Cancel');renderLog();draw();
}
function renderLog(){
 $('list').replaceChildren();$('empty').hidden=logs.length>0;$('clear').hidden=!logs.length;
 for(const entry of logs){
   const li=document.createElement('li'),title=document.createElement('span'),kind=document.createElement('small'),time=document.createElement('time');
   title.textContent=entry.summary[lang];kind.textContent=entry.kind[lang];time.textContent=entry.time;time.dir='ltr';
   li.append(title,kind,time);$('list').append(li);
 }
}
function remember(plan,ar,en){
 logs.unshift({summary:plan.summary,kind:{ar,en},time:new Date().toTimeString().slice(0,5)});logs=logs.slice(0,8);renderLog();
}
function show(kind,summary,details='',warn=false){
 $('result').hidden=false;$('result').classList.toggle('warn',warn);
 $('kind').textContent=kind;$('summary').textContent=summary;$('details').textContent=details;
 $('run').hidden=true;$('cancel').hidden=!busy;
}
function lock(value){
 busy=value;
 for(const b of document.querySelectorAll('#lang,#modes button,#examples button,#submit,#mic,#command,#file,#batch,#steps button'))b.disabled=value;
 $('cancel').hidden=!value;
}
function reset(){
 serial++;$('run').onclick=null;$('result').hidden=true;$('run').hidden=true;
}
function abort(){
 reset();active?.abort();active=null;
 if(recorder)recorder.cancel();
 lock(false);
 if(connected)request('stop').catch(()=>{});
 if(!connected)return show(tr('توقف','Stop'),tr('لا توجد خطوات قيد التنفيذ.','No actions running.'));
 show(tr('إلغاء','Cancel'),tr('أُلغي الطلب. لا يمكن التراجع عن أمر وصل إلى النظام.','Cancelled. Already dispatched actions cannot be undone.'));
}
async function verify(plan,text){
 const id=++serial;
 lock(true);active=new AbortController();
 try{
  if(plan.action.type!=='open')show(tr('تحديد النافذة','Select target'),tr('انتقل للنافذة المطلوبة خلال ٤ ثوانٍ.','Focus the target window within 4 seconds.'),tr('ابقَ هناك حتى يكتمل التحديد، ثم عُد للموافقة.','Hold focus until capture finishes, then return to approve.'));
  const ready=await request('prepare',{text},active.signal);if(id!==serial)return;
  show(tr('تأكيد الإجراء','Confirm action'),ready.summary[lang],plan.action.type==='open'?tr('سيُرسل طلب الفتح فور الموافقة.','The launch request is sent on approval.'):tr('بعد الموافقة عُد خلال ٤ ثوانٍ إلى النافذة التي اخترتها. ضع المؤشر فوقها للتمرير.','After approval, return to the same window within 4 seconds. For scrolling, place the pointer over it.'));
  $('run').hidden=false;label('run','السماح مرة واحدة','Allow once');
  $('run').onclick=async()=>{
    show(tr('تنفيذ','Dispatch'),plan.action.type==='open'?tr('جارٍ الفتح…','Opening…'):tr('انتقل الآن إلى النافذة المطلوبة.','Focus your target now.'));
    try{
     await request('confirm',{ticket:ready.ticket},active.signal);if(id!==serial)return;
     remember(plan,'أُرسل','Sent');show(tr('أُرسل الأمر للنظام','Dispatched to OS'),ready.summary[lang],tr('تحقق من النتيجة على جهازك.','Check the result on your device.'));
    }catch{if(id===serial)error();}
    finally{if(id===serial)lock(false);}
  };
 }catch{if(id===serial){lock(false);error();}}
}
function error(){
 show(tr('تعذّر التنفيذ','Unavailable'),tr('تحقّق من الصلاحيات أو أعد المعاينة.','Check permissions or preview the command again.'),'',true);
}
$('form').onsubmit=async e=>{
 e.preventDefault();if(busy)return;
 const text=$('command').value;
 if(mode==='sequence'){
   const group=previewSequence($('batch').value);
   $('steps').replaceChildren();$('steps').hidden=true;
   if(group.status!=='ready'){
     const messages={
       'too-many':tr('الحد الأقصى خمس خطوات.','Use no more than five steps.'),
       'invalid':tr('الأمر غير مدعوم ضمن الخطوات.','This step is unsupported.'),
       'too-long':tr('اختصر الأمر إلى ٥١٢ حرفًا أو أقل.','Use up to 512 characters per command.'),
       'empty':tr('أدخل أمرًا واحدًا في كل سطر.','Enter one command per line.')
     };
     return show(tr('السطر ','Line ')+group.line,messages[group.reason],tr('لم تُعتمد أي خطوة.','No steps accepted.'),true);
   }
   displaySteps(group.steps.map(s=>s.text));
   return show(tr('معاينة محلية','Local preview'),tr('اختر خطوة لمراجعتها.','Choose a step to review.'),tr('يمكنك الرجوع إلى الخطوات لتعديلها.','Return to Steps to edit the list.'));
 }
 if(mode==='vision')return askImage(text);
 if(mode==='plan')return askPlan(text);
 const plan=planCommand(text);
 if(plan.status==='stop'){abort();return;}
 if(plan.status!=='ready'){show(tr('الأوامر','Commands'),plan.summary[lang],'',plan.status==='blocked');return;}
 const guide=mode==='guide';
 remember(plan,guide?'إرشاد':'معاينة',guide?'Guide':'Preview');
 show(guide?tr('الإرشاد','Guide'):tr('المعاينة','Preview'),plan.summary[lang],guide?plan.guide[lang]:plan.action.type==='type'?plan.action.text:tr('لم يُنفّذ أي إجراء.','No action taken.'));
 if(!guide&&enabled&&plan.canExecute){
   if(platform==='darwin'&&plan.action.type==='scroll'){$('details').textContent=tr('التمرير غير متاح على ماك.','Scrolling is unavailable on Mac.');return;}
   $('run').hidden=false;label('run','مراجعة التنفيذ','Review action');$('run').onclick=()=>verify(plan,text);
 }
};
function displaySteps(steps){
   for(const [i,step] of steps.entries()){
    const btn=document.createElement('button');
    btn.textContent=(i+1)+' · '+planCommand(step).summary[lang];
    btn.onclick=()=>{
      if(busy)return;
      mode='preview';reset();render();$('steps').hidden=false;
      $('command').value=step;$('form').requestSubmit();
    };
    $('steps').append(btn);
   }
   $('steps').hidden=false;
}
async function askPlan(text){
 const id=++serial;lock(true);active=new AbortController();
 $('steps').replaceChildren();$('steps').hidden=true;
 show('Ollama',tr('جارٍ إعداد الخطوات…','Planning…'));
 try{
   const {steps}=await request('plan',{text,lang},active.signal);
   if(id!==serial)return;
   if(!Array.isArray(steps)||!steps.length||steps.length>5||steps.some(s=>!planCommand(s).canExecute))throw Error();
   displaySteps(steps);
   show('Ollama',tr('اختر خطوة لمعاينتها.','Select one step to preview.'));
 }catch{if(id===serial)show('Ollama',tr('تعذّر إعداد خطوات مدعومة. تحقق من نموذج التخطيط المحلي.','No supported plan available. Check your local model.'),'',true);}
 finally{if(id===serial)lock(false);}
}
function base64(bytes){
 let s='';for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(s);
}
async function askImage(question){
 const file=$('file').files[0];
 if(!file||file.type!=='image/png'||file.size>3145728)return show('PNG',tr('اختر صورة PNG لا تتجاوز ٣ ميجابايت.','Select a PNG up to 3 MB.'),'',true);
 const id=++serial;lock(true);active=new AbortController();
 show('Ollama',tr('جارٍ فحص الصورة محليًا…','Reading image locally…'));
 try{
  const bytes=base64(new Uint8Array(await file.arrayBuffer()));if(id!==serial)return;
  const r=await request('vision',{bytes,question,lang},active.signal);
  if(id===serial)show('Ollama',tr('إرشاد من النموذج','Model guidance'),r.text);
 }catch{if(id===serial)show('Ollama',tr('تعذّر تحليل الصورة. تحقق من الملف ونموذج الرؤية المحلي.','Check the image and your local vision model.'),'',true);}
 finally{if(id===serial)lock(false);}
}
function wav(samples){
 const out=new ArrayBuffer(44+samples.length*2),dv=new DataView(out);
 const put=(offset,text)=>[...text].forEach((c,i)=>dv.setUint8(offset+i,c.charCodeAt(0)));
 put(0,'RIFF');dv.setUint32(4,out.byteLength-8,true);put(8,'WAVEfmt ');dv.setUint32(16,16,true);dv.setUint16(20,1,true);dv.setUint16(22,1,true);dv.setUint32(24,16000,true);dv.setUint32(28,32000,true);dv.setUint16(32,2,true);dv.setUint16(34,16,true);put(36,'data');dv.setUint32(40,samples.length*2,true);
 samples.forEach((s,i)=>dv.setInt16(44+i*2,Math.max(-1,Math.min(1,s))*32767,true));
 return base64(new Uint8Array(out));
}
function recordAudio(){
 return new Promise(async (resolve,reject)=>{
   let stream,timer;
   const cleanup=()=>{clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop());recorder=null;$('rec').hidden=true;$('mic').classList.remove('active');};
   const id=serial;
   try{
    stream=await navigator.mediaDevices.getUserMedia({audio:true});
    if(id!==serial){stream.getTracks().forEach(t=>t.stop());return reject(Error());}
    const parts=[],r=new MediaRecorder(stream);
    r.ondataavailable=e=>parts.push(e.data);
    r.onstop=()=>{cleanup();resolve(new Blob(parts,{type:r.mimeType}));};
    r.onerror=()=>{cleanup();reject(Error());};
    r.start();timer=setTimeout(()=>{if(r.state==='recording')r.stop();},25000);
    recorder={stop:()=>{if(r.state==='recording')r.stop();},cancel:()=>{if(r.state==='recording')r.stop();}};
    $('rec').hidden=false;$('mic').classList.add('active');$('mic').disabled=false;
    show('Whisper',tr('تحدّث الآن واضغط المربع لإنهاء التسجيل.','Speak, then press the square to finish.'));
   }catch(err){cleanup();reject(err);}
 });
}
$('mic').onclick=async()=>{
 if(recorder){recorder.stop();return;}
 if(busy)return;
 const id=++serial;lock(true);active=new AbortController();
 show('Whisper',tr('في انتظار إذن الميكروفون…','Waiting for microphone permission…'));
 try{
   const clip=await recordAudio();if(id!==serial)return;
   $('mic').disabled=true;show('Whisper',tr('جارٍ تحويل الصوت إلى نص…','Transcribing locally…'));
   const ctx=new OfflineAudioContext(1,1,16000);
   const buffer=await ctx.decodeAudioData(await clip.arrayBuffer());if(id!==serial)return;
   const {text}=await request('voice',{lang,bytes:wav(buffer.getChannelData(0))},active.signal);
   if(id!==serial)return;
   if(text.length>512)throw Error();
   $('command').value=text;
   show('Whisper',tr('راجع النص قبل المتابعة.','Review the transcript before continuing.'));
 }catch{if(id===serial)show('Whisper',tr('تحقق من إذن الميكروفون وخادم Whisper المحلي.','Check microphone access and your local Whisper server.'),'',true);}
 finally{if(id===serial)lock(false);}
};
$('clear').onclick=()=>{logs=[];renderLog();};
$('lang').onclick=()=>{lang=tr('en','ar');$('steps').hidden=true;reset();render();};
$('theme').onclick=()=>{document.documentElement.dataset.theme=document.documentElement.dataset.theme==='dark'?'light':'dark';};
$('batch').oninput=()=>{reset();$('steps').hidden=true;};
$('command').oninput=()=>{reset();$('steps').hidden=true;};$('file').onchange=reset;
$('cancel').onclick=abort;
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(busy)abort();else reset();}});
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>setMode(b.dataset.mode);
window.addEventListener('resize',draw);
window.addEventListener('pagehide',()=>{if(busy){active?.abort();recorder?.cancel();}});
render();
if(token)request('status').then(info=>{enabled=info.enabled;platform=info.platform;connected=true;render();}).catch(()=>{});
