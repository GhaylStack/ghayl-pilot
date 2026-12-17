import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {watchWindowsStop} from './windows.mjs';
import {makeControl} from './control.mjs';
import {transcribeWav,inspectImage,suggestSteps} from './local-ai.mjs';

const assets=new Map([['/','web/index.html'],['/mark.svg','site/mark.svg'],['/favicon.svg','site/favicon.svg'],['/style.css','web/style.css'],['/ui.mjs','web/ui.mjs'],
  ['/sequence.mjs','src/sequence.mjs'],['/core.mjs','src/core.mjs'],['/commands.mjs','src/commands.mjs']]);
async function parseBody(req,max) {
  const chunks=[]; let length=0;
  for await(const chunk of req){
    length+=chunk.length;if(length>max)throw Error('request too large');
    chunks.push(chunk);
  }
  const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if(!data || typeof data!=='object'||Array.isArray(data))throw Error('invalid request');
  return data;
}

export async function startPilot({enabled=false,port=0,execute,capture,wait,watchStop=process.platform==="win32"&&!execute?watchWindowsStop:null,planner=suggestSteps,transcribe=transcribeWav,inspect=inspectImage}={}){
  const token=randomBytes(32).toString('hex');
  const control=makeControl({enabled,execute,capture,wait});
  let origin, modelRequest=null, closeWatcher, halted=false;
  function halt(){
    halted=true;
    control.disable();
    modelRequest?.abort();
  }
  function status(){
    return {enabled:enabled&&!halted,halted,shortcut:!!closeWatcher&&!halted,platform:process.platform,version:'1.2.0-rc.1'};
  }
  const server=createServer({requestTimeout:15000,headersTimeout:10000},async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    res.setHeader('Permissions-Policy','camera=(), microphone=(self), display-capture=()');
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data: blob:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
    const json=(code,body)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(body));};
    try{
      if('http://'+req.headers.host!==origin)return json(403,{error:'host'});
      if(req.method==='GET' && assets.has(req.url)){
        const name=assets.get(req.url);
        const contents=await readFile(new URL('../'+name,import.meta.url));
        const mime=name.endsWith('svg')?'image/svg+xml':name.endsWith('html')?'text/html':name.endsWith('css')?'text/css':'text/javascript';
        res.writeHead(200,{'Content-Type':mime+'; charset=utf-8'});return res.end(contents);
      }
      if(req.method!=='POST'||!req.url.startsWith('/api/'))return json(404,{error:'route'});
      if(req.headers.origin!==origin || req.headers.authorization!=='Bearer '+token ||
         req.headers['content-type']!=='application/json')return json(403,{error:'access'});
      const route=req.url.slice(5);
      const data=await parseBody(req,route==='vision'?4200000:route==='voice'?1300000:4096);
      if(route==='status')return json(200,status());
      if(route==='stop'){control.stop();modelRequest?.abort();return json(200,{stopped:true});}
      if(route==='prepare'||route==='confirm'){
        if(halted)return json(409,{error:'halted'});
        const onClose=()=>{if(!res.writableEnded)control.stop();};
        res.once('close',onClose);
        try{return json(200,route==='prepare'?await control.prepare(data.text):await control.confirm(data.ticket));}
        finally{res.off('close',onClose);}
      }
      if(route==='voice'||route==='vision'||route==='plan'){
        if(modelRequest)return json(409,{error:'busy'});
        if(!['ar','en'].includes(data.lang)||(route!=='plan'&&typeof data.bytes!=='string'))throw Error();
        const job=new AbortController();
        modelRequest=job;
        res.once('close',()=>{if(!res.writableEnded)job.abort();});
        try{
          if(route==='plan')return json(200,{steps:await planner(data.text,data.lang,job.signal)});
          const bytes=Buffer.from(data.bytes,'base64');
          const text=route==='voice'?await transcribe(bytes,data.lang,job.signal):await inspect(bytes,data.question,data.lang,job.signal);
          return json(200,{text});
        } finally {modelRequest=null;}
      }
      return json(404,{error:'route'});
    }catch{return json(400,{error:'unavailable'});}
  });
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(port,'127.0.0.1',ok);});
  origin='http://127.0.0.1:'+server.address().port;
  if(enabled && watchStop){
    try{closeWatcher=await watchStop(halt);}catch{halt();}
  }
  return {origin,token,status,stop(){closeWatcher?.();control.disable();modelRequest?.abort();server.close();server.closeAllConnections();}};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const app=await startPilot({enabled:process.argv.slice(2).includes('--control')});
  console.log('Ghayl Pilot · '+(app.status().halted?'Preview (stop shortcut unavailable)':app.status().shortcut?'Control enabled · Ctrl+Alt+F9 disables control':app.status().enabled?'Control enabled':'Preview')+'\n'+app.origin+'/#'+app.token+'\nKeep this URL private. Ctrl+C to stop.');
  const shutdown=()=>{app.stop();process.exit(0);};
  process.once('SIGINT',shutdown);process.once('SIGTERM',shutdown);
}
