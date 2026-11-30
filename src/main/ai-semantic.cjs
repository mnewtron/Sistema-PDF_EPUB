'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{spawn}=require('node:child_process');
const {validateJob,CORPUS}=require('./ai-local.cjs');
const config=require('./ai-lab/model.json');
const worker=path.join(__dirname,'ai-lab','semantic_worker.py');
function installedRuntime(){
 if(process.platform!=='win32'||process.arch!=='x64'||!process.env.LOCALAPPDATA)return null;
 const root=path.join(process.env.LOCALAPPDATA,'MarcialReader-AI','F8-02');
 return {root,python:path.join(root,'venv','Scripts','python.exe'),model:path.join(root,'model')};
}
function regular(p,dir=false){const s=fs.lstatSync(p);if(s.isSymbolicLink()||!(dir?s.isDirectory():s.isFile()))throw Error('Runtime redirecionado ou inválido.');return s;}
function ready(runtime){
 try{
  if(!runtime)return false;
  for(let p=runtime.root;;p=path.dirname(p)){regular(p,true);if(p===path.dirname(p))break;}
  for(const p of [path.dirname(runtime.python),path.dirname(path.dirname(runtime.python)),runtime.model])regular(p,true);
  const exe=regular(runtime.python);if(exe.size>16*1024*1024)return false;for(const n of Object.keys(config.files))regular(path.join(runtime.model,n));
  const manifest=path.join(runtime.root,'inventory.json');if(regular(manifest).size>8*1024*1024)return false;
  const m=JSON.parse(fs.readFileSync(manifest,'utf8'));
  const record=m.files?.[path.relative(runtime.root,runtime.python).split(path.sep).join('/')];
  if(!record||record.bytes!==exe.size||record.sha256!==crypto.createHash('sha256').update(fs.readFileSync(runtime.python)).digest('hex'))return false;
  return m.stage==='F8-02'&&m.revision===config.revision&&m.verified===true&&Object.entries(config.versions).every(([n,v])=>m.versions?.[n]===v);
 }catch{return false;}
}
function rank(job,response){
 validateJob(job);
 const rows=CORPUS.filter(r=>job.scope.includes(r.document));
 if(!response||Object.keys(response).sort().join(',')!=='dimension,elapsedMs,scores,version'||response.version!==1||response.dimension!==384||!Number.isInteger(response.elapsedMs)||response.elapsedMs<0||response.elapsedMs>90000||!Array.isArray(response.scores)||response.scores.length!==rows.length||response.scores.some(s=>!Number.isFinite(s)||s< -1||s>1))throw Error('Resposta inválida do motor local.');
 const ordered=rows.map((r,i)=>({...r,similarity:response.scores[i]})).sort((a,b)=>b.similarity-a.similarity);
 const top=ordered[0],next=ordered[1],accepted=top.similarity>=config.minScore&&(!next||top.similarity-next.similarity>=config.minMargin);
 return {version:1,method:'semantic',scope:[...job.scope],matches:accepted?[top]:[],elapsedMs:response.elapsedMs,dimension:384};
}
function createSemanticService({getWindow,runtime=installedRuntime,launch=spawn,isReady=ready,otherBusy=()=>false}){
 let busy=null;
 const allowed=e=>{const w=getWindow();return w&&!w.isDestroyed()&&e.sender===w.webContents&&e.senderFrame===w.webContents.mainFrame;};
 const fail=error=>({ok:false,error});
 const status=(e,...args)=>allowed(e)&&!args.length?{ok:true,value:{available:isReady(runtime()),model:'multilingual-e5-small',dimension:384,busy:!!busy}}:fail('Solicitação não autorizada.');
 function reset(){if(busy){busy.stop('Consulta cancelada.');}}
 const cancel=(e,...args)=>{if(!allowed(e)||args.length)return fail('Solicitação não autorizada.');const pending=!!busy;reset();return {ok:true,value:pending};};
 const search=async(e,...args)=>{
  if(!allowed(e)||args.length!==1)return fail('Solicitação não autorizada.');
  const job=args[0];try{validateJob(job);}catch(err){return fail(err.message);}
  if(busy||otherBusy())return fail('Já existe uma consulta em execução.');
  const rt=runtime();if(!isReady(rt))return fail('Motor local não preparado. Use a pesquisa lexical ou instale o runtime F8-02.');
  return new Promise(resolve=>{
   let child,finished=false,output=[],bytes=0,errBytes=0,timer,forceTimer,reason=null;
   const settle=result=>{if(finished)return;finished=true;clearTimeout(timer);clearTimeout(forceTimer);busy=null;resolve(result);};
   const stop=msg=>{if(finished||reason)return;reason=msg;try{child?.kill();}catch{}if(!finished)forceTimer=setTimeout(()=>{if(!finished)try{child?.kill('SIGKILL');}catch{}},1000);};
   try{
    const env={};for(const k of ['SystemRoot','WINDIR','TEMP','TMP','LOCALAPPDATA','USERPROFILE'])if(process.env[k])env[k]=process.env[k];
    env.PATH=process.platform==='win32'&&env.SystemRoot?path.join(env.SystemRoot,'System32'):'/usr/bin:/bin';
    env.HF_HUB_OFFLINE='1';env.TRANSFORMERS_OFFLINE='1';env.TOKENIZERS_PARALLELISM='false';env.OMP_NUM_THREADS='2';env.OPENBLAS_NUM_THREADS='2';
    child=launch(rt.python,['-I','-B',worker,rt.model],{cwd:rt.root,env,windowsHide:true,shell:false,stdio:['pipe','pipe','pipe']});
    busy={stop};timer=setTimeout(()=>stop('Tempo limite da consulta excedido.'),60000);
    child.on('error',()=>settle(fail(reason||'Falha ao iniciar o motor local.')));
    child.stdout.on('data',b=>{bytes+=b.length;if(bytes>8192)stop('Resposta excessiva do motor.');else output.push(b);});
    child.stderr.on('data',b=>{errBytes+=b.length;if(errBytes>8192)stop('Saída de diagnóstico excessiva.');});
    child.stdin.on('error',()=>stop('Falha de comunicação com o motor.'));
    child.on('close',code=>{if(reason)return settle(fail(reason));if(code!==0)return settle(fail('Motor local falhou. Confira a instalação e o inventário.'));try{settle({ok:true,value:rank(job,JSON.parse(Buffer.concat(output).toString('utf8')))});}catch{settle(fail('Resposta inválida do motor local.'));}});
    child.stdin.end(JSON.stringify(job));
   }catch{settle(fail('Falha ao iniciar o motor local.'));}
  });
 };
 return {status,search,cancel,reset,isBusy:()=>!!busy};
}
module.exports={installedRuntime,ready,rank,createSemanticService};
