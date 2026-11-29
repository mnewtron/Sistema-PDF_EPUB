'use strict';
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const {spawn}=require('node:child_process');
const {authorized}=require('./preferences-ipc.cjs');
const {validateDestination}=require('./ocr-batch.cjs');
const {writeNew}=require('./notebook.cjs');
const SHA='c408bf65f66ad6067d20214eff0961faf2295d3d05dbb653622e33dd2df3b12a';
const fields=['userPassword','userConfirmation','ownerPassword','ownerConfirmation','permissions'];
const flags=['print','copy','modify','annotate'];
const exact=(o,keys)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
function validateJob(j){
 if(!exact(j,fields)||!exact(j.permissions,flags)||flags.some(k=>typeof j.permissions[k]!=='boolean')||
 ![j.userPassword,j.ownerPassword].every(v=>typeof v==='string'&&/^[\x20-\x7e]{12,64}$/.test(v)&&!/[\r\n]/.test(v))||
 j.userPassword===j.ownerPassword||j.userPassword!==j.userConfirmation||j.ownerPassword!==j.ownerConfirmation)throw Error('Senhas ou permissões inválidas. Use senhas distintas, confirmadas, de 12 a 64 caracteres ASCII.');
 return j;
}
function verifyFixture(root){
 const file=path.join(root,'resources','fixtures','estudo_busca.pdf');
 if(!fs.lstatSync(file).isFile()||crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')!==SHA)throw Error('Amostra de segurança alterada.');
}
function verifyRuntime(root){
 const info=JSON.parse(fs.readFileSync(path.join(root,'inventory.json'),'utf8'));
 const pins={pypdf:'6.21.4',cryptography:'50.0.0',cffi:'2.1.1',pycparser:'3.0'};
 if(!exact(info.versions,Object.keys(pins))||Object.keys(pins).some(k=>info.versions[k]!==pins[k])||!info.files||typeof info.files!=='object')throw Error('Inventário inválido.');
 const seen=new Set();
 function walk(dir){
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
   const file=path.join(dir,entry.name),rel=path.relative(root,file).split(path.sep).join('/');
   const stat=fs.lstatSync(file);
   if(stat.isSymbolicLink())throw Error('Link no runtime.');
   if(stat.isDirectory()){walk(file);continue;}
   if(!stat.isFile())throw Error('Arquivo inválido.');
   if(rel==='inventory.json')continue;
   if(!Object.hasOwn(info.files,rel)||crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')!==info.files[rel])throw Error('Runtime divergente.');
   seen.add(rel);
  }
 }
 walk(root);
 if(seen.size!==Object.keys(info.files).length||!seen.has('Scripts/python.exe'))throw Error('Runtime incompleto.');
}
function windowsEngine(){
 if(process.platform!=='win32'||!process.env.LOCALAPPDATA)throw Error('Runtime de segurança indisponível.');
 const root=path.join(process.env.LOCALAPPDATA,'MarcialReader-Security','F7-01B');
 verifyRuntime(root);
 const exe=path.join(root,'Scripts','python.exe');
 if(!fs.lstatSync(exe).isFile())throw Error('Runtime de segurança indisponível.');
 return exe;
}
function execute(exe,job,signal){
 return new Promise((resolve,reject)=>{
  if(signal.aborted)return reject(Error('Cancelado.'));
  const script=path.join(__dirname,'security-lab','protect.py');
  const env=process.platform==='win32'?{SystemRoot:process.env.SystemRoot||'C:\\Windows',WINDIR:process.env.WINDIR||'C:\\Windows',PATH:path.join(process.env.SystemRoot||'C:\\Windows','System32')}: {PATH:'/usr/bin:/bin',LANG:'C.UTF-8'};
  const child=spawn(exe,['-I','-B',script],{shell:false,windowsHide:true,stdio:['pipe','pipe','ignore'],env,cwd:path.dirname(script)});
  let chunks=[],size=0,done=false;
  const abort=()=>finish(false);
  const timer=setTimeout(abort,30000);
  function finish(ok,data){if(done)return;done=true;clearTimeout(timer);signal.removeEventListener('abort',abort);if(!ok)child.kill();chunks=[];ok?resolve(data):reject(Error('Não foi possível gerar e verificar a cópia protegida. Confira o runtime de segurança.'));}
  signal.addEventListener('abort',abort,{once:true});
  child.on('error',abort);child.stdin.on('error',abort);
  child.stdout.on('data',b=>{size+=b.length;if(size>1024*1024)abort();else if(!done)chunks.push(b);});
  child.on('close',code=>{if(done)return;try{if(code!==0)throw Error();const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(!exact(data,['pdf'])||typeof data.pdf!=='string')throw Error();const bytes=Buffer.from(data.pdf,'base64');if(bytes.toString('base64')!==data.pdf||bytes.length>512*1024||!bytes.subarray(0,8).equals(Buffer.from('%PDF-2.0')))throw Error();finish(true,bytes);}catch{abort();}});
  child.stdin.end(JSON.stringify(job));
 });
}
function createProtectionService({getWindow,dialog,engine=windowsEngine,run=execute,documents=()=>undefined,projectRoot=path.resolve(__dirname,'../..')}){
 let active=null,generation=0;
 const fail=error=>({ok:false,error}),ok=value=>({ok:true,value});
 function reset(){generation++;active?.abort();}
 async function protect(e,...a){
  if(!authorized(e,getWindow())||a.length!==1||active)return fail('Solicitação inválida ou operação em andamento.');
  let job;try{job=validateJob(a[0]);}catch(e){return fail(e.message);}
  const ctrl=new AbortController();active=ctrl;const token=generation;
  const live=()=>token===generation&&!ctrl.signal.aborted&&authorized(e,getWindow());
  try{
   verifyFixture(projectRoot);
   let exe;try{exe=engine();}catch{return fail('Instale o runtime separado F7-01B conforme o roteiro.');}
   const d=await dialog.showSaveDialog(getWindow(),{title:'Salvar cópia de demonstração protegida',defaultPath:path.join(documents()||'.','MarcialReader_protegido.pdf'),filters:[{name:'PDF',extensions:['pdf']}]});
   if(d.canceled)return ok({canceled:true});
   if(!live())return fail('Operação cancelada.');
   validateDestination(d.filePath,'.pdf',projectRoot);
   const result=await run(exe,job,ctrl.signal);
   if(!live())return fail('Operação cancelada.');
   verifyFixture(projectRoot);
   validateDestination(d.filePath,'.pdf',projectRoot);
   await writeNew(d.filePath,result,'pdf');
   return ok({canceled:false,name:path.basename(d.filePath)});
  }catch(e){return fail(e.message==='Amostra de segurança alterada.'?e.message:'Não foi possível salvar a cópia protegida. Verifique o runtime, destino exclusivo e fora do projeto.');}
  finally{active=null;job=null;}
 }
 return {protect,reset};
}
module.exports={validateJob,verifyFixture,execute,createProtectionService,windowsEngine};
