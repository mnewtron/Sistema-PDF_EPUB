'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {spawn}=require('node:child_process');
const {authorized}=require('./preferences-ipc.cjs');
const {validateDestination}=require('./ocr-batch.cjs');
const {writeNew}=require('./notebook.cjs');
const {windowsEngine}=require('./pdf-protection.cjs');
const sources=Object.freeze({
 normal:['sanitizacao_demo.pdf','fd85dfe48ae57cd5b361404dc8a1cd6d36a083d5c9a22c77a2ba79b9b6b85491'],
 signed:['assinatura_marcador_demo.pdf','1d8cdb4e73436247576f338eb5457ae17452ec415a717f61b2110fc3057cef6a']
});
const exact=(o,k)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(n=>Object.hasOwn(o,n));
function validateJob(j){
 if(!exact(j,['sample','mode','targets','confirmed'])||!['normal','signed'].includes(j.sample)||!['sanitize','redact'].includes(j.mode)||j.confirmed!==true||!Array.isArray(j.targets)||j.targets.length>2||j.targets.some(t=>!['p1','p2'].includes(t))||new Set(j.targets).size!==j.targets.length||(j.mode==='redact')!==!!j.targets.length)throw Error('Selecione a operação, os trechos previstos e confirme a criação da cópia.');
 return j;
}
function verifyFixture(root,sample){
 const [name,sha]=sources[sample];
 const file=path.join(root,'resources','fixtures','security',name);
 const stat=fs.lstatSync(file);
 if(!stat.isFile()||stat.size>65536||crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')!==sha)throw Error('Amostra de segurança alterada.');
}
function execute(exe,job,signal){
 return new Promise((resolve,reject)=>{
  if(signal.aborted)return reject(Error('Cancelado.'));
  const script=path.join(__dirname,'security-lab','sanitize.py');
  const env=process.platform==='win32'?{SystemRoot:process.env.SystemRoot||'C:\\Windows',WINDIR:process.env.WINDIR||'C:\\Windows',PATH:path.join(process.env.SystemRoot||'C:\\Windows','System32')}: {PATH:'/usr/bin:/bin',LANG:'C.UTF-8'};
  const child=spawn(exe,['-I','-B',script],{shell:false,windowsHide:true,stdio:['pipe','pipe','ignore'],env,cwd:path.dirname(script)});
  let chunks=[],size=0,done=false;
  const abort=()=>finish(false);
  const timer=setTimeout(abort,30000);
  function finish(ok,data){if(done)return;done=true;clearTimeout(timer);signal.removeEventListener('abort',abort);if(!ok)child.kill();chunks=[];ok?resolve(data):reject(Error('Falha na verificação da amostra.'));}
  signal.addEventListener('abort',abort,{once:true});child.on('error',abort);child.stdin.on('error',abort);
  child.stdout.on('data',b=>{size+=b.length;if(size>128*1024)abort();else if(!done)chunks.push(b);});
  child.on('close',code=>{if(done)return;try{
   if(code!==0)throw Error();const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
   if(exact(data,['blocked'])&&data.blocked===true)return finish(true,{blocked:true});
   if(!exact(data,['pdf'])||typeof data.pdf!=='string')throw Error();
   const bytes=Buffer.from(data.pdf,'base64');
   if(bytes.toString('base64')!==data.pdf||bytes.length>65536||!bytes.subarray(0,8).equals(Buffer.from('%PDF-1.3')))throw Error();
   finish(true,{bytes});
  }catch{abort();}});
  child.stdin.end(JSON.stringify(job));
 });
}
function createSanitizationService({getWindow,dialog,engine=windowsEngine,run=execute,documents=()=>undefined,projectRoot=path.resolve(__dirname,'../..')}){
 let active=null,generation=0;
 const fail=error=>({ok:false,error}),ok=value=>({ok:true,value});
 function reset(){generation++;active?.abort();}
 async function sanitize(e,...a){
  if(!authorized(e,getWindow())||a.length!==1||active)return fail('Solicitação inválida ou operação em andamento.');
  let job;try{job=validateJob(a[0]);}catch(e){return fail(e.message);}
  const ctrl=new AbortController();active=ctrl;const token=generation;
  const live=()=>token===generation&&!ctrl.signal.aborted&&authorized(e,getWindow());
  try{
   verifyFixture(projectRoot,job.sample);
   let exe;try{exe=engine();}catch{return fail('Runtime de segurança F7-01B indisponível ou divergente.');}
   // Signature screening and verified reconstruction must precede the save dialog.
   const result=await run(exe,job,ctrl.signal);
   if(!live())return fail('Operação cancelada.');
   verifyFixture(projectRoot,job.sample);
   if(result?.blocked===true)return fail('Bloqueado: indicador de assinatura digital detectado. Alterações poderiam invalidar a assinatura; nenhuma cópia criada. A validade não foi avaliada.');
   if(job.sample!=='normal'||!Buffer.isBuffer(result?.bytes)||result.bytes.length>65536||!result.bytes.subarray(0,8).equals(Buffer.from('%PDF-1.3')))return fail('Amostra ou saída inválida.');
   const d=await dialog.showSaveDialog(getWindow(),{title:'Salvar cópia verificada',defaultPath:path.join(documents()||'.',job.mode==='redact'?'MarcialReader_tarjado.pdf':'MarcialReader_sanitizado.pdf'),filters:[{name:'PDF',extensions:['pdf']}]});
   if(d.canceled)return ok({canceled:true});
   if(!live())return fail('Operação cancelada.');
   validateDestination(d.filePath,'.pdf',projectRoot);
   verifyFixture(projectRoot,job.sample);
   await writeNew(d.filePath,result.bytes,'pdf');
   return ok({canceled:false,name:path.basename(d.filePath)});
  }catch(e){return fail(e.message==='Amostra de segurança alterada.'?e.message:'Não foi possível gerar ou salvar a cópia. Confira o runtime, a amostra e um destino exclusivo fora do projeto.');}
  finally{active=null;}
 }
 return {sanitize,reset};
}
module.exports={validateJob,verifyFixture,execute,createSanitizationService};
