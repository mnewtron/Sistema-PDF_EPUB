'use strict';
const fs=require('node:fs'),path=require('node:path');
const {authorized}=require('./preferences-ipc.cjs');
const {fixture,accuracy,execute,inspect,windowsEngine}=require('./ocr-lab.cjs');
const pdf=require('./ocr-pdf.cjs'),pdfMeta=require('./ocr-pdf-fixture.cjs'),txtMeta=require('./ocr-fixtures.cjs');
const prep=require('./ocr-preprocess.cjs'),prepMeta=require('./ocr-preprocess-fixtures.cjs');
const {publishCopy}=require('./editor-lab.cjs');
const {diagnose}=require('./scanner-wia.cjs');
const CATALOG=Object.freeze([
 {id:'por',label:'Imagem em português',kind:'image',language:'por',steps:1},
 {id:'eng',label:'Imagem em inglês',kind:'image',language:'eng',steps:1},
 {id:'pdf',label:'PDF digitalizado de duas páginas',kind:'pdf',language:'auto',steps:2},
 ...Object.entries(prepMeta).map(([id,m])=>({id,label:m.label,kind:'prep',language:m.language,steps:m.layout==='table'?8:m.layout==='columns'?2:1})),
 {id:'failure',label:'Falha simulada (teste controlado)',kind:'simulation',language:'eng',steps:1}
].map(Object.freeze));
const byId=new Map(CATALOG.map(x=>[x.id,x]));
const ok=value=>({ok:true,value}),fail=error=>({ok:false,error});
const msg=e=>e instanceof Error?e.message.slice(0,220):'Falha no processamento.';
const safeText=s=>{s=s.replace(/\r\n/g,'\n').trim();if(!s||Buffer.byteLength(s)>16384||/[\x00-\x08\x0b\x0e-\x1f\x7f\uFFFD]/u.test(s))throw Error('Texto OCR vazio ou inválido.');return s;};
function plan(v){
 if(!v||Array.isArray(v)||typeof v!=='object'||Object.keys(v).sort().join(',')!=='items,version'||v.version!==1||!Array.isArray(v.items)||v.items.length<1||v.items.length>CATALOG.length)throw Error('Selecione de 1 a 8 amostras.');
 const ids=new Set();
 return v.items.map(x=>{
  if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).sort().join(',')!=='id,language'||typeof x.id!=='string'||!byId.has(x.id)||ids.has(x.id)||!['por','eng','por+eng','auto'].includes(x.language)||(x.language==='auto'&&x.id!=='pdf'))throw Error('Item ou idioma inválido ou repetido.');
  ids.add(x.id);return {id:x.id,language:x.language};
 });
}
function init(items){
 return {status:'running',startedAt:new Date().toISOString(),endedAt:null,engineVersion:null,items:items.map(x=>({...x,label:byId.get(x.id).label,status:'queued',steps:byId.get(x.id).steps,stepsDone:0,elapsedMs:null,accuracy:null,text:'',message:''})),pdfReady:false};
}
function snapshot(state){
 if(!state)return null;
 const items=state.items.map(x=>({...x})),counts={queued:0,running:0,done:0,error:0,canceled:0};
 for(const i of items)counts[i.status]++;
 const totalSteps=items.reduce((n,i)=>n+i.steps,0),processedSteps=items.reduce((n,i)=>n+i.stepsDone,0);
 return {...state,items,counts,totalSteps,processedSteps,percentage:Math.round(processedSteps/totalSteps*100),finished:counts.done+counts.error+counts.canceled,total:items.length};
}
function assertNotCanceled(signal){if(signal.aborted)throw Error('Operação cancelada.');}
function languageCheck(info,lang){if(!lang.split('+').every(l=>info.languages.includes(l)))throw Error('Idioma OCR não instalado: '+lang);}
async function recognize(item,runtime,info,signal,exec,step){
 const lang=item.language,meta=byId.get(item.id);
 if(meta.kind==='simulation')throw Error('Falha simulada: esta amostra não foi enviada ao motor.');
 const run=async(image,l,psm,tsv=false)=>{
  assertNotCanceled(signal);languageCheck(info,l);
  const args=['stdin','stdout','--tessdata-dir',runtime.data,'-l',l,'--oem','1','--psm',String(psm),'--dpi','300'];
  if(tsv)args.push('tsv');
  const raw=await exec(runtime,args,image,signal);assertNotCanceled(signal);return raw;
 };
 if(meta.kind==='image'){
  const f=fixture(item.id),text=safeText(await run(f.bytes,lang,6));step();fixture(item.id);
  return {text,accuracy:accuracy(text,f.meta.reference)};
 }
 if(meta.kind==='pdf'){
  const src=pdf.source(),words=[],texts=[],scores=[];
  for(let n=0;n<2;n++){
   const l=lang==='auto'?pdfMeta.pages[n].id:lang,w=pdf.parseTsv(await run(src.images[n],l,6,true)),text=pdf.plain(w);
   words.push(w);texts.push(text);scores.push(accuracy(text,txtMeta[pdfMeta.pages[n].id].reference));step();
  }
  const bytes=pdf.searchablePdf(src.bytes,words);
  return {text:texts.map((s,n)=>'Página '+(n+1)+'\n'+s).join('\n\n'),accuracy:Math.round((scores[0]+scores[1])*50)/100,pdf:bytes};
 }
 const src=prep.source(item.id),m=src.meta,adjust=item.id==='cadastro';
 const config={rotation:m.orientation,noise:adjust,contrast:adjust,deskew:adjust,threshold:adjust};
 const transformed=prep.transform(src.image,config),texts=[];
 for(const region of prep.regions(transformed.image,m.layout)){
  texts.push(safeText(await run(prep.pgm(region.image),lang,m.layout==='table'?7:6)));step();
 }
 prep.source(item.id);
 const text=texts.join('\n');return {text,accuracy:accuracy(text,m.reference)};
}
function report(state){
 const s=snapshot(state);
 if(!s||s.status==='running')throw Error('Aguarde o encerramento do lote.');
 const lines=['MarcialReader — Relatório OCR em lote (laboratório)','Início: '+s.startedAt,'Fim: '+s.endedAt,'Motor: '+(s.engineVersion||'indisponível'),'Estado: '+s.status,'Total: '+s.total+' | Concluídos: '+s.counts.done+' | Falhas: '+s.counts.error+' | Cancelados: '+s.counts.canceled,'Amostras sintéticas; nenhuma captura física ou documento pessoal processado.',''];
 for(const i of s.items){
  lines.push('=== '+i.label+' ===','Idioma: '+i.language,'Estado: '+i.status,'Etapas: '+i.stepsDone+'/'+i.steps,'Tempo (ms): '+(i.elapsedMs??'—'),'Acurácia (%): '+(i.accuracy??'—'),i.message,i.text,'');
 }
 return Buffer.from('\ufeff'+lines.join('\r\n'),'utf8');
}
function validateDestination(destination,ext,projectRoot){
 if(typeof destination!=='string'||!path.isAbsolute(destination)||destination.startsWith('\\\\')||destination.startsWith('//')||path.extname(destination).toLowerCase()!==ext)throw Error('Destino inválido.');
 const parent=path.dirname(destination);
 for(let p=parent;;p=path.dirname(p)){const s=fs.lstatSync(p);if(s.isSymbolicLink()||!s.isDirectory())throw Error('Pasta de destino inválida.');if(path.dirname(p)===p)break;}
 if(projectRoot){const rel=path.relative(fs.realpathSync(projectRoot),fs.realpathSync(parent));if(rel===''||(!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel)))throw Error('Salve fora da pasta do projeto, por exemplo em Documentos.');}
 if(fs.existsSync(destination))throw Error('Já existe um arquivo com esse nome.');
}
function publishText(destination,bytes,projectRoot){
 validateDestination(destination,'.txt',projectRoot);
 const dir=fs.mkdtempSync(path.join(path.dirname(destination),'.mr-ocr-'));
 try{const file=path.join(dir,'report.txt'),fd=fs.openSync(file,'wx',0o600);try{fs.writeFileSync(fd,bytes);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}fs.linkSync(file,destination);}
 finally{fs.rmSync(dir,{recursive:true,force:true});}
}
function createBatchLab({getWindow,dialog,engine=windowsEngine,exec=execute,scan=diagnose,documents=()=>undefined,projectRoot=path.resolve(__dirname,'../..')}){
 let state=null,active=null,preparedPdf=null,scanCtrl=null,saving=false,generation=0;
 const auth=(e,a,n)=>authorized(e,getWindow())&&a.length===n;
 function reset(){generation++;active?.abort();scanCtrl?.abort();state=null;preparedPdf=null;}
 const allowed=()=>!active&&!scanCtrl&&!saving;
 async function work(current,ctrl,token){
  const live=()=>token===generation&&state===current;
  let runtime,info,error;
  try{runtime=engine();info=await inspect(runtime,ctrl.signal,exec);if(live())current.engineVersion=info.version;}catch(e){error=msg(e);}
  for(const item of current.items){
   if(ctrl.signal.aborted||!live())break;
   item.status='running';const t=performance.now();
   try{
    if(error)throw Error(error);
    const result=await recognize(item,runtime,info,ctrl.signal,exec,()=>{item.stepsDone++;});
    assertNotCanceled(ctrl.signal);if(!live())break;
    item.text=result.text;item.accuracy=result.accuracy;item.status='done';item.message='Concluído.';
    if(result.pdf){preparedPdf=result.pdf;current.pdfReady=true;}
   }catch(e){
    item.status=ctrl.signal.aborted?'canceled':'error';item.message=ctrl.signal.aborted?'Cancelado durante o processamento.':msg(e);
   }finally{item.elapsedMs=Math.round(performance.now()-t);}
  }
  for(const i of current.items){if(i.status==='queued'||i.status==='running'){i.status='canceled';i.message='Não processado (cancelamento).';}}
  current.status=ctrl.signal.aborted?'canceled':'finished';current.endedAt=new Date().toISOString();
 }
 return {reset,
  catalog(e,...a){return auth(e,a,0)?ok(CATALOG):fail('Origem ou solicitação inválida.');},
  start(e,...a){
   if(!auth(e,a,1))return fail('Origem ou solicitação inválida.');
   if(!allowed())return fail('Aguarde a operação atual.');
   try{const p=plan(a[0]),current=init(p),ctrl=new AbortController(),token=++generation;
    state=current;preparedPdf=null;active=ctrl;
    void work(current,ctrl,token).catch(e=>{for(const i of current.items)if(['queued','running'].includes(i.status)){i.status='error';i.message=msg(e);}current.status='finished';current.endedAt=new Date().toISOString();}).finally(()=>{if(active===ctrl)active=null;});
    return ok(snapshot(current));
   }catch(e){return fail(msg(e));}
  },
  status(e,...a){return auth(e,a,0)?ok(snapshot(state)):fail('Origem ou solicitação inválida.');},
  cancel(e,...a){if(!auth(e,a,0))return fail('Origem ou solicitação inválida.');active?.abort();scanCtrl?.abort();return ok(null);},
  clear(e,...a){if(!auth(e,a,0))return fail('Origem ou solicitação inválida.');reset();return ok(null);},
  async scanner(e,...a){
   if(!auth(e,a,0))return fail('Origem ou solicitação inválida.');
   if(!allowed())return fail('Aguarde a operação atual.');
   const c=new AbortController();scanCtrl=c;
   try{const result=await scan(c.signal);if(c.signal.aborted||!authorized(e,getWindow()))return fail('Diagnóstico cancelado.');return ok(result);}
   catch(e){return fail(msg(e));}finally{if(scanCtrl===c)scanCtrl=null;}
  },
  async save(e,...a){
   if(!auth(e,a,1)||!['report','pdf'].includes(a[0]))return fail('Origem ou solicitação inválida.');
   if(!allowed()||!state||state.status==='running'||(a[0]==='pdf'&&!preparedPdf))return fail('Nenhuma saída pronta para salvar.');
   const token=generation,type=a[0],ext=type==='report'?'.txt':'.pdf';
   saving=true;
   try{
    const bytes=type==='report'?report(state):preparedPdf,filename=type==='report'?'MarcialReader_OCR_lote.txt':'MarcialReader_OCR_lote_pesquisavel.pdf',dir=documents();
    const choice=await dialog.showSaveDialog(getWindow(),{title:'Salvar saída do lote OCR',defaultPath:dir?path.join(dir,filename):filename,filters:[{name:type==='report'?'Texto':'PDF',extensions:[ext.slice(1)]}]});
    if(choice.canceled)return ok({canceled:true});
    if(token!==generation||!authorized(e,getWindow()))throw Error('Operação cancelada.');
    if(type==='report')publishText(choice.filePath,bytes,projectRoot);else{validateDestination(choice.filePath,ext,projectRoot);pdf.source();publishCopy(choice.filePath,bytes);}
    return ok({canceled:false,name:path.basename(choice.filePath)});
   }catch(e){return fail(msg(e));}finally{saving=false;}
  }
 };
}
module.exports={CATALOG,plan,init,snapshot,recognize,report,validateDestination,publishText,createBatchLab};
