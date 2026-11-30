'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{spawn}=require('node:child_process');
const study=require('./ai-study.cjs'),materials=require('./ai-materials.cjs');
const {validateDestination}=require('./ocr-batch.cjs'),{writeNew}=require('./notebook.cjs');
const {CORPUS}=require('./ai-local.cjs'),config=require('./ai-gen-lab/model.json');
const TASKS=Object.freeze([
 Object.freeze({id:'oxygen',row:0,question:'Qual gás as plantas liberam?',expected:'oxigênio'}),
 Object.freeze({id:'vapor',row:1,question:'Qual é o estado da água após a evaporação: vapor ou gelo?',expected:'vapor'}),
 Object.freeze({id:'map',row:3,question:'O que organiza conceitos centrais e relações?',expected:'mapa mental'})
]);
function task(job){if(!job||Object.keys(job).sort().join(',')!=='id,version'||job.version!==1||!TASKS.some(t=>t.id===job.id))throw Error('Selecione uma pergunta fixa do laboratório.');return TASKS.find(t=>t.id===job.id);}
function prompt(t){return '<|im_start|>system\nResponda apenas com o termo do trecho fornecido, em português.\n<|im_end|>\n<|im_start|>user\nTrecho: '+CORPUS[t.row].text+'\nPergunta: '+t.question+'\n<|im_end|>\n<|im_start|>assistant\n';}
function result(t,raw,elapsedMs){
 if(!raw.trimEnd().endsWith('[end of text]'))throw Error('Geração incompleta.');
 const answer=raw.trimEnd().slice(0,-'[end of text]'.length).trim();
 if(answer.length>80||answer.normalize('NFC').toLowerCase().replace(/[.!]$/,'')!==t.expected)throw Error('Resposta não confirmada pelo laboratório.');
 return {version:1,id:t.id,answer,source:CORPUS[t.row],elapsedMs,model:config.model};
}

// Strict UTF-8 first. Windows native console builds can emit an OEM/ANSI code page.
// Do not repair replacement characters, strip accents, or relax the answer contract.
const LEGACY_WINDOWS=Object.freeze({"cp1252":"\u20ac\ufffd\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\ufffd\u017d\ufffd\ufffd\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\ufffd\u017e\u0178\u00a0\u00a1\u00a2\u00a3\u00a4\u00a5\u00a6\u00a7\u00a8\u00a9\u00aa\u00ab\u00ac\u00ad\u00ae\u00af\u00b0\u00b1\u00b2\u00b3\u00b4\u00b5\u00b6\u00b7\u00b8\u00b9\u00ba\u00bb\u00bc\u00bd\u00be\u00bf\u00c0\u00c1\u00c2\u00c3\u00c4\u00c5\u00c6\u00c7\u00c8\u00c9\u00ca\u00cb\u00cc\u00cd\u00ce\u00cf\u00d0\u00d1\u00d2\u00d3\u00d4\u00d5\u00d6\u00d7\u00d8\u00d9\u00da\u00db\u00dc\u00dd\u00de\u00df\u00e0\u00e1\u00e2\u00e3\u00e4\u00e5\u00e6\u00e7\u00e8\u00e9\u00ea\u00eb\u00ec\u00ed\u00ee\u00ef\u00f0\u00f1\u00f2\u00f3\u00f4\u00f5\u00f6\u00f7\u00f8\u00f9\u00fa\u00fb\u00fc\u00fd\u00fe\u00ff","cp850":"\u00c7\u00fc\u00e9\u00e2\u00e4\u00e0\u00e5\u00e7\u00ea\u00eb\u00e8\u00ef\u00ee\u00ec\u00c4\u00c5\u00c9\u00e6\u00c6\u00f4\u00f6\u00f2\u00fb\u00f9\u00ff\u00d6\u00dc\u00f8\u00a3\u00d8\u00d7\u0192\u00e1\u00ed\u00f3\u00fa\u00f1\u00d1\u00aa\u00ba\u00bf\u00ae\u00ac\u00bd\u00bc\u00a1\u00ab\u00bb\u2591\u2592\u2593\u2502\u2524\u00c1\u00c2\u00c0\u00a9\u2563\u2551\u2557\u255d\u00a2\u00a5\u2510\u2514\u2534\u252c\u251c\u2500\u253c\u00e3\u00c3\u255a\u2554\u2569\u2566\u2560\u2550\u256c\u00a4\u00f0\u00d0\u00ca\u00cb\u00c8\u0131\u00cd\u00ce\u00cf\u2518\u250c\u2588\u2584\u00a6\u00cc\u2580\u00d3\u00df\u00d4\u00d2\u00f5\u00d5\u00b5\u00fe\u00de\u00da\u00db\u00d9\u00fd\u00dd\u00af\u00b4\u00ad\u00b1\u2017\u00be\u00b6\u00a7\u00f7\u00b8\u00b0\u00a8\u00b7\u00b9\u00b3\u00b2\u25a0\u00a0"});
function decodeLegacy(buffer,table){
 let s='';for(const b of buffer){const c=b<128?String.fromCharCode(b):table[b-128];if(c==='\ufffd')throw Error('Byte indefinido na codificação Windows.');s+=c;}return s;
}
function decodeEngineResult(buffer,validate,platform=process.platform){
 if(!Buffer.isBuffer(buffer))throw Error('Saída do motor inválida.');
 let decoded;
 try{decoded=new TextDecoder('utf-8',{fatal:true}).decode(buffer);}
 catch{
  if(platform!=='win32')throw Error('Codificação UTF-8 inválida.');
  const accepted=new Map();
  for(const table of Object.values(LEGACY_WINDOWS)){
   try{const text=decodeLegacy(buffer,table),value=validate(text);accepted.set(text,value);}catch{}
  }
  if(accepted.size!==1)throw Error('Resposta não confirmada pelo laboratório ou codificação Windows ambígua.');
  return accepted.values().next().value;
 }
 return validate(decoded);
}

function installedRuntime(){if(process.platform!=='win32'||process.arch!=='x64'||!process.env.LOCALAPPDATA)return null;const root=path.join(process.env.LOCALAPPDATA,'MarcialReader-AI','F8-03A');return {root,exe:path.join(root,'bin','llama-completion.exe'),model:path.join(root,config.modelFile.name)};}
function regular(p,dir=false){const s=fs.lstatSync(p);if(s.isSymbolicLink()||!(dir?s.isDirectory():s.isFile()))throw Error('Runtime inválido.');return s;}
function ready(rt){try{if(!rt)return false;for(let p=rt.root;;p=path.dirname(p)){regular(p,true);if(p===path.dirname(p))break;}regular(path.dirname(rt.exe),true);return regular(rt.model).size===config.modelFile.bytes&&Object.entries(config.files).every(([n,r])=>regular(path.join(rt.root,'bin',n)).size===r.bytes)&&fs.readdirSync(path.join(rt.root,'bin')).sort().join(',')===Object.keys(config.files).sort().join(',');}catch{return false;}}
async function verify(rt,signal){if(signal?.aborted||!ready(rt))return false;for(const [p,r] of [[rt.model,config.modelFile],...Object.entries(config.files).map(([n,r])=>[path.join(rt.root,'bin',n),r])]){const hash=crypto.createHash('sha256');for await(const b of fs.createReadStream(p,{signal}))hash.update(b);if(hash.digest('hex')!==r.sha256)return false;}return true;}
// The Windows CRT can corrupt non-ASCII argv before llama.cpp reads the prompt.
 // Send the canonical synthetic prompt as its original UTF-8 bytes, without a BOM.
function preparePrompt(t){
 const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'mr-ai-'));
 const file=path.join(dir,'prompt.bin');
 try{fs.writeFileSync(file,Buffer.from(t.mode?study.studyPrompt(t):prompt(t),'utf8'),{flag:'wx',mode:0o600});}catch(err){try{fs.unlinkSync(file);}catch{}try{fs.rmdirSync(dir);}catch{}throw err;}
 return {file,cleanup(){try{fs.unlinkSync(file);}catch(err){if(err.code!=='ENOENT')throw err;}try{fs.rmdirSync(dir);}catch(err){if(err.code!=='ENOENT')throw err;}}};
}
function args(rt,t,promptFile){if(typeof promptFile!=='string'||!path.isAbsolute(promptFile))throw Error('Caminho temporário inválido.');return ['-m',rt.model,'--offline','-ngl','0','-t','4','-tb','4','-c','512','-b','128','-ub','128','-n',t.mode?'64':'24','--temp','0','--seed','42','--no-conversation','--no-display-prompt','--simple-io','--no-context-shift','-bf',promptFile];}
function createGenerativeService({getWindow,runtime=installedRuntime,isReady=ready,verifyFiles=verify,launch=spawn,otherBusy=()=>false,dialog=null,clipboard=null,projectRoot=path.resolve(__dirname,'../..')}){
 let busy=null,lastStudy=null,lastMaterial=null,exporting=false,epoch=0;const allowed=e=>{const w=getWindow();return w&&!w.isDestroyed()&&e.sender===w.webContents&&e.senderFrame===w.webContents.mainFrame;},fail=error=>({ok:false,error});
 const status=(e,...a)=>allowed(e)&&!a.length?{ok:true,value:{available:isReady(runtime()),model:config.model,busy:!!busy,tasks:TASKS.map(t=>({id:t.id,question:t.question,source:CORPUS[t.row].reference}))}}:fail('Solicitação não autorizada.');
 function reset(){lastStudy=null;lastMaterial=null;epoch++;if(busy)busy.stop('Geração cancelada.');}
 const cancel=(e,...a)=>{if(!allowed(e)||a.length)return fail('Solicitação não autorizada.');const pending=!!busy;reset();return {ok:true,value:pending};};
 async function run(e,...a){
  if(!allowed(e)||a.length!==1)return fail('Solicitação não autorizada.');
  let t;try{t=task(a[0]);}catch(err){return fail(err.message);}
  return execute(t);
 }
 const studyCatalog=(e,...a)=>allowed(e)&&!a.length?{ok:true,value:study.catalog()}:fail('Solicitação não autorizada.');
 async function studyRun(e,...a){
  if(!allowed(e)||a.length!==1)return fail('Solicitação não autorizada.');
  if(busy||exporting||otherBusy())return fail('Já existe uma operação de IA em execução.');
  let t;try{t=study.select(a[0]);}catch(err){return fail(err.message);}
  lastStudy=null;epoch++;
  if(!t)return {ok:true,value:{version:1,kind:'no-evidence'}};
  const current=epoch,r=await execute(t);if(r.ok&&current===epoch&&allowed(e)){lastStudy=r.value;return r;}return r.ok?fail('Operação cancelada.'):r;
 }
 const studyClear=(e,...a)=>{if(!allowed(e)||a.length||busy||exporting)return fail('Solicitação não autorizada ou operação em andamento.');lastStudy=null;epoch++;return {ok:true,value:true};};
 function studyCopy(e,...a){if(!allowed(e)||a.length!==1||a[0]!==true||!lastStudy||busy||exporting||!clipboard)return fail('Revise a resposta antes de copiar.');try{clipboard.writeText(study.report(lastStudy));return {ok:true,value:true};}catch{return fail('Não foi possível copiar.');}}
 async function studyExport(e,...a){if(!allowed(e)||a.length!==1||a[0]!==true||!lastStudy||busy||exporting||!dialog)return fail('Revise a resposta antes de exportar.');exporting=true;const current=epoch,r=lastStudy;try{const choice=await dialog.showSaveDialog(getWindow(),{title:'Exportar estudo com IA local',defaultPath:'MarcialReader_Estudo_IA.txt',filters:[{name:'Texto UTF-8',extensions:['txt']}]});if(choice.canceled)return {ok:true,value:{canceled:true}};if(current!==epoch||!allowed(e))return fail('Exportação cancelada.');validateDestination(choice.filePath,'.txt',projectRoot);await writeNew(choice.filePath,Buffer.from('\ufeff'+study.report(r)),'txt');return {ok:true,value:{canceled:false,name:path.basename(choice.filePath)}};}catch{return fail('Não foi possível exportar. Use um arquivo novo fora do projeto.');}finally{exporting=false;}}
 const materialCatalog=(e,...a)=>allowed(e)&&!a.length?{ok:true,value:materials.catalog()}:fail('Solicitação não autorizada.');
 async function materialRun(e,...a){
  if(!allowed(e)||a.length!==1)return fail('Solicitação não autorizada.');
  if(busy||exporting||otherBusy())return fail('Já existe uma operação de IA em execução.');
  let t;try{t=materials.select(a[0]);}catch(err){return fail(err.message);}
  lastMaterial=null;lastStudy=null;const current=++epoch;
  const r=await execute(t.study);
  if(!r.ok)return r;
  if(current!==epoch||!allowed(e))return fail('Operação cancelada.');
  try{lastMaterial=materials.build(t,r.value,crypto.randomUUID());return {ok:true,value:lastMaterial};}catch(err){return fail(err.message);}
 }
 const materialClear=(e,...a)=>{if(!allowed(e)||a.length||busy||exporting)return fail('Solicitação não autorizada ou operação em andamento.');lastMaterial=null;epoch++;return {ok:true,value:true};};
 async function materialExport(e,...a){
  if(!allowed(e)||a.length!==1||busy||exporting||otherBusy()||!dialog)return fail('Revise o material antes de exportar.');
  let data;try{data=materials.exportData(lastMaterial,a[0]);}catch(err){return fail(err.message);}
  const format=a[0].format,current=epoch;exporting=true;
  try{const choice=await dialog.showSaveDialog(getWindow(),{title:'Exportar material de estudo',defaultPath:'MarcialReader_Material_IA.'+format,filters:[{name:format==='json'?'JSON estruturado':'Texto UTF-8',extensions:[format]}]});
   if(choice.canceled)return {ok:true,value:{canceled:true}};
   if(epoch!==current||!allowed(e))return fail('Exportação cancelada.');
   validateDestination(choice.filePath,'.'+format,projectRoot);await writeNew(choice.filePath,Buffer.from((format==='txt'?'\ufeff':'')+materials.serialize(data,format),'utf8'),format);return {ok:true,value:{canceled:false,name:path.basename(choice.filePath)}};
  }catch{return fail('Não foi possível exportar. Use um arquivo novo fora do projeto.');}finally{exporting=false;}
 }
 async function execute(t){
  if(busy||exporting||otherBusy())return fail('Já existe uma operação de IA em execução.');
  const rt=runtime();if(!isReady(rt))return fail('Modelo generativo não preparado.');
  return new Promise(resolve=>{
   let child,temporary,done=false,reason=null,timer,forceTimer,out=[],bytes=0,errBytes=0;const verification=new AbortController();const start=Date.now();
   const settle=r=>{if(done)return;done=true;clearTimeout(timer);clearTimeout(forceTimer);verification.abort();try{temporary?.cleanup();}catch{r=fail('Não foi possível remover o arquivo temporário da IA.');}busy=null;resolve(r);};
   const stop=msg=>{if(done||reason)return;reason=msg;verification.abort();if(!child){settle(fail(reason));return;}if(child)try{child.kill();}catch{}if(!done)forceTimer=setTimeout(()=>{if(!done)try{child.kill('SIGKILL');}catch{}},1000);};
   busy={stop};timer=setTimeout(()=>stop('Tempo limite de geração excedido.'),90000);
   (async()=>{try{
    const valid=await verifyFiles(rt,verification.signal);if(done||reason)return settle(fail(reason));if(!valid)return settle(fail('Integridade do modelo ou motor divergente.'));
    const env={};for(const k of ['SystemRoot','WINDIR','TEMP','TMP','LOCALAPPDATA','USERPROFILE'])if(process.env[k])env[k]=process.env[k];
    env.PATH=process.platform==='win32'&&env.SystemRoot?path.join(env.SystemRoot,'System32'):'/usr/bin:/bin';
    temporary=preparePrompt(t);
    child=launch(rt.exe,args(rt,t,temporary.file),{cwd:path.dirname(rt.exe),env,windowsHide:true,shell:false,stdio:['ignore','pipe','pipe']});
    child.on('error',()=>settle(fail(reason||'Falha ao iniciar modelo generativo.')));
    child.stdout.on('data',b=>{bytes+=b.length;if(bytes>4096)stop('Resposta excessiva.');else out.push(b);});
    child.stderr.on('data',b=>{errBytes+=b.length;if(errBytes>65536)stop('Diagnóstico excessivo.');});
    child.on('close',code=>{if(reason)return settle(fail(reason));if(code!==0)return settle(fail('Motor generativo falhou.'));try{settle({ok:true,value:decodeEngineResult(Buffer.concat(out),text=>t.mode?study.studyResult(t,text,Date.now()-start,config.model):result(t,text,Date.now()-start))});}catch(err){settle(fail(err.message));}});
   }catch{settle(fail(reason||'Falha na verificação ou execução do motor.'));}})();
  });
 }
 return {status,run,cancel,reset,studyCatalog,studyRun,studyClear,studyCopy,studyExport,materialCatalog,materialRun,materialClear,materialExport,isBusy:()=>!!busy||exporting};
}
module.exports={preparePrompt,decodeEngineResult,TASKS,task,prompt,result,args,ready,verify,installedRuntime,createGenerativeService};
