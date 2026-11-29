'use strict';
const path=require('node:path');
const {spawn}=require('node:child_process');
const {authorized}=require('./preferences-ipc.cjs');
const {validateDestination}=require('./ocr-batch.cjs');
const {writeNew}=require('./notebook.cjs');
const {windowsEngine}=require('./pdf-protection.cjs');
const {verifyFixture}=require('./pdf-protection.cjs');
const exact=(o,k)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(n=>Object.hasOwn(o,n));
function validateJob(j){
 if(!exact(j,['mode','confirmed'])||!['visual','digital'].includes(j.mode)||j.confirmed!==true)throw Error('Selecione a modalidade e confirme a demonstração.');
 return j;
}
function execute(exe,job,signal){
 return new Promise((resolve,reject)=>{
  if(signal.aborted)return reject(Error('Cancelado.'));
  const script=path.join(__dirname,'security-lab','sign.py');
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
   if(!exact(data,['pdf'])||typeof data.pdf!=='string')throw Error();
   const bytes=Buffer.from(data.pdf,'base64');
   if(bytes.toString('base64')!==data.pdf||bytes.length>65536||!/^%PDF-1\.[3-7]/.test(bytes.subarray(0,8).toString()))throw Error();
   finish(true,{bytes});
  }catch{abort();}});
  child.stdin.end(JSON.stringify(job));
 });
}
function createSignatureService({getWindow,dialog,engine=windowsEngine,run=execute,documents=()=>undefined,projectRoot=path.resolve(__dirname,'../..')}){
 let active=null,generation=0;
 const fail=error=>({ok:false,error}),ok=value=>({ok:true,value});
 function reset(){generation++;active?.abort();}
 async function sign(e,...a){
  if(!authorized(e,getWindow())||a.length!==1||active)return fail('Solicitação inválida ou operação em andamento.');
  let job;try{job=validateJob(a[0]);}catch(e){return fail(e.message);}
  const ctrl=new AbortController();active=ctrl;const token=generation;
  const live=()=>token===generation&&!ctrl.signal.aborted&&authorized(e,getWindow());
  try{
   verifyFixture(projectRoot);
   let exe;try{exe=engine();}catch{return fail('Runtime de segurança F7-01B indisponível ou divergente.');}
   const d=await dialog.showSaveDialog(getWindow(),{title:'Salvar demonstração de assinatura',defaultPath:path.join(documents()||'.','MarcialReader_assinatura_'+job.mode+'_LAB.pdf'),filters:[{name:'PDF',extensions:['pdf']}]});
   if(d.canceled)return ok({canceled:true});
   if(!live())return fail('Operação cancelada.');
   validateDestination(d.filePath,'.pdf',projectRoot);
   const result=await run(exe,job,ctrl.signal);
   if(!live())return fail('Operação cancelada.');
   verifyFixture(projectRoot);
   if(!Buffer.isBuffer(result?.bytes)||result.bytes.length>65536||!/^%PDF-1\.[3-7]/.test(result.bytes.subarray(0,8).toString()))return fail('Saída inválida.');
   validateDestination(d.filePath,'.pdf',projectRoot);
   await writeNew(d.filePath,result.bytes,'pdf');
   return ok({canceled:false,name:path.basename(d.filePath)});
  }catch(e){return fail(e.message==='Amostra de segurança alterada.'?e.message:'Não foi possível gerar ou salvar a cópia. Confira o runtime e um destino exclusivo fora do projeto.');}
  finally{active=null;}
 }
 return {sign,reset};
}
module.exports={validateJob,execute,createSignatureService};
