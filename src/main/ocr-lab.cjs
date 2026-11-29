'use strict';
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const {spawn}=require('node:child_process');
const {authorized}=require('./preferences-ipc.cjs');
const FIXTURES=require('./ocr-fixtures.cjs');
const ROOT=path.resolve(__dirname,'../../resources/fixtures/ocr');
const LANGS=['por','eng','por+eng'];
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const ok=value=>({ok:true,value});
const fail=error=>({ok:false,error});
function fixture(id){
 if(typeof id!=='string'||!Object.hasOwn(FIXTURES,id))throw Error('Amostra não autorizada.');
 const f=FIXTURES[id],p=path.join(ROOT,f.file);
 if(!fs.lstatSync(p).isFile()||fs.statSync(p).size>512*1024)throw Error('Amostra inválida.');
 const bytes=fs.readFileSync(p);
 if(hash(bytes)!==f.sha256)throw Error('Amostra alterada. Laboratório bloqueado.');
 return {bytes,meta:f};
}
function job(input){
 if(!input||Array.isArray(input)||typeof input!=='object'||Object.keys(input).sort().join(',')!=='fixture,language,version'||input.version!==1||typeof input.fixture!=='string'||!Object.hasOwn(FIXTURES,input.fixture)||!LANGS.includes(input.language))throw Error('Solicitação de OCR inválida.');
 return {fixture:input.fixture,language:input.language};
}
const normalize=s=>Array.from(s.normalize('NFC').replace(/\s+/gu,' ').trim());
function accuracy(text,ref){
 const a=normalize(text),b=normalize(ref);
 if(a.length>4096||b.length>4096||!b.length)throw Error('Resultado excede o escopo da amostra.');
 let prev=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){
  const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(prev[j]+1,next[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=next;
 }
 return Math.round(Math.max(0,1-prev[b.length]/b.length)*10000)/100;
}
function windowsEngine(){
 if(process.platform!=='win32'||process.arch!=='x64')throw Error('OCR de laboratório disponível no Windows x64.');
 const base=process.env.ProgramFiles;
 if(!base||!path.isAbsolute(base)||base.startsWith('\\\\'))throw Error('Pasta Program Files indisponível.');
 const folder=path.join(base,'Tesseract-OCR');
 const exe=path.join(folder,'tesseract.exe'),data=path.join(folder,'tessdata');
 for(const p of [folder,data])if(!fs.existsSync(p)||!fs.lstatSync(p).isDirectory()||fs.lstatSync(p).isSymbolicLink())throw Error('Instale o Tesseract OCR 5 x64 no local padrão.');
 if(!fs.existsSync(exe)||!fs.lstatSync(exe).isFile())throw Error('Instale o Tesseract OCR 5 x64 no local padrão.');
 const env={OMP_THREAD_LIMIT:'2'};
 for(const k of ['SystemRoot','WINDIR','TEMP','TMP'])if(process.env[k])env[k]=process.env[k];
 if(!env.SystemRoot)throw Error('SystemRoot indisponível.');
 env.PATH=folder+path.delimiter+path.join(env.SystemRoot,'System32');
 return {exe,data,cwd:folder,env};
}
function execute(engine,args,input,signal,timeout=30000,maxOutput=65536){
 return new Promise((resolve,reject)=>{
  if(signal?.aborted){reject(Error('Operação cancelada.'));return;}
  const child=spawn(engine.exe,args,{cwd:engine.cwd,env:engine.env,shell:false,windowsHide:true,stdio:['pipe','pipe','pipe']});
  let out=[],outSize=0,errSize=0,reason='',settled=false;
  const stop=message=>{reason=reason||message;child.kill();};
  const cancel=()=>stop('Operação cancelada.');
  const timer=setTimeout(()=>stop('Tempo limite do OCR excedido.'),timeout);
  const finish=(err,value)=>{if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener('abort',cancel);err?reject(err):resolve(value);};
  signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)cancel();
  child.stdout.on('data',b=>{outSize+=b.length;if(outSize>maxOutput){stop('Saída OCR excedeu o limite.');return;}out.push(b);});
  child.stderr.on('data',b=>{errSize+=b.length;if(errSize>65536)stop('Diagnóstico OCR excedeu o limite.');});
  child.stdin.on('error',()=>{});
  child.on('error',()=>finish(Error('Não foi possível iniciar o Tesseract.')));
  child.on('close',code=>{if(reason||code!==0)return finish(Error(reason||'Tesseract não concluiu a operação. Confira a instalação e os idiomas.'));finish(null,Buffer.concat(out).toString('utf8'));});
  child.stdin.end(input||undefined);
 });
}
async function inspect(engine,signal,exec=execute){
 const version=(await exec(engine,['--version'],null,signal,8000)).split(/\r?\n/)[0].trim();
 if(!/^tesseract v?5\.\d+(?:\.\d+)?(?:[-+._\w]*)?$/.test(version)||version.length>100)throw Error('É necessário Tesseract 5.');
 const output=await exec(engine,['--list-langs','--tessdata-dir',engine.data],null,signal,8000);
 const found=output.split(/\r?\n/).map(s=>s.trim());
 const languages=['por','eng'].filter(l=>found.includes(l));
 if(!languages.length)throw Error('Instale os idiomas português (por) e inglês (eng).');
 return {version,languages};
}
function createOcrLab({getWindow,engine=windowsEngine,exec=execute}){
 let active=null;
 function reset(){active?.abort();}
 async function controlled(event,args,n,fn){
  if(!authorized(event,getWindow())||args.length!==n)return fail('Origem ou solicitação inválida.');
  if(active)return fail('Aguarde o OCR em andamento.');
  const ctrl=new AbortController();active=ctrl;
  try {const value=await fn(ctrl.signal);if(ctrl.signal.aborted)throw Error('Operação cancelada.');return ok(value);}
  catch(e){return fail(e instanceof Error?e.message.slice(0,220):'Falha no OCR.');}
  finally{if(active===ctrl)active=null;}
 }
 return {
  reset,
  preview(event,...args){
   if(!authorized(event,getWindow())||args.length!==1)return fail('Origem ou solicitação inválida.');
   try{const {bytes,meta}=fixture(args[0]);return ok({label:meta.label,preview:'data:image/png;base64,'+bytes.toString('base64')});}
   catch(e){return fail(e.message);}
  },
  status(event,...args){return controlled(event,args,0,async signal=>inspect(engine(),signal,exec));},
  run(event,...args){return controlled(event,args,1,async signal=>{
   const request=job(args[0]),{bytes,meta}=fixture(request.fixture);
   const runtime=engine(),info=await inspect(runtime,signal,exec);
   if(!request.language.split('+').every(l=>info.languages.includes(l)))throw Error('Idioma OCR não instalado.');
   const t=performance.now();
   const text=(await exec(runtime,['stdin','stdout','--tessdata-dir',runtime.data,'-l',request.language,'--oem','1','--psm','6','--dpi','300'],bytes,signal)).replace(/\r\n/g,'\n').trim();
   if(!text||Buffer.byteLength(text)>16384||/[\x00-\x08\x0b\x0e-\x1f\x7f\uFFFD]/u.test(text))throw Error('Resultado vazio ou inválido.');
   fixture(request.fixture);
   return {fixture:request.fixture,language:request.language,version:info.version,text,reference:meta.reference,accuracy:accuracy(text,meta.reference),elapsedMs:Math.round(performance.now()-t),originalPreserved:true};
  });},
  cancel(event,...args){if(!authorized(event,getWindow())||args.length!==0)return fail('Origem ou solicitação inválida.');reset();return ok(null);}
 };
}
module.exports={fixture,job,accuracy,execute,inspect,windowsEngine,createOcrLab};
