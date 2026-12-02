'use strict';
const path=require('node:path'),fs=require('node:fs');
const {authorized}=require('./preferences-ipc.cjs');
const {readSource,extensions}=require('./office-import.cjs');
const {makeOffice,documentHtml,validateSections}=require('./office-documents.cjs');
const {validateDestination}=require('./ocr-batch.cjs');
const {writeNew}=require('./notebook.cjs');
const ok=value=>({ok:true,value}),fail=error=>({ok:false,error:String(error).slice(0,240)});
function createOfficeService({getWindow,hasPdf,dialog,printPdf,documents=()=>undefined,projectRoot=path.resolve(__dirname,'../..')}){
 let busy=false,generation=0,source=null;
 function reset(){generation++;source=null;}
 async function save(e,bytes,ext,stillValid){
  const dir=documents(),name='MarcialReader_convertido.'+ext;
  const r=await dialog.showSaveDialog(getWindow(),{title:'Salvar conversão como',defaultPath:dir?path.join(dir,name):name,filters:[{name:ext.toUpperCase(),extensions:[ext]}]});
  if(r.canceled)return ok({canceled:true});
  if(!authorized(e,getWindow())||!stillValid())return fail('Conversão cancelada.');
  validateDestination(r.filePath,'.'+ext,projectRoot);await writeNew(r.filePath,bytes,ext);
  return ok({canceled:false,name:path.basename(r.filePath)});
 }
 const auth=(e,a,n)=>authorized(e,getWindow())&&a.length===n&&!busy;
 return {reset,
  async choose(e,...a){
   if(!auth(e,a,0))return fail('Solicitação inválida ou conversão em andamento.');
   busy=true;const token=generation;
   try{
    const r=await dialog.showOpenDialog(getWindow(),{title:'Selecionar documento Office, HTML ou EPUB',properties:['openFile'],filters:[{name:'Office, HTML e EPUB',extensions}]});
    if(r.canceled)return ok(null);
    if(!Array.isArray(r.filePaths)||r.filePaths.length!==1)return fail('Escolha um documento.');
    const input=await readSource(r.filePaths[0]);
    if(token!==generation||!authorized(e,getWindow()))return fail('Seleção cancelada.');
    source=input;return ok(input);
   }catch(e){return fail(e.message);}finally{busy=false;}
  },
  async import(e,...a){
   if(!auth(e,a,1)||!source)return fail('Nenhum documento autorizado.');
   busy=true;const token=generation,current=source;
   try{
    const limits=current.format==='epub'?{maxSections:1000,maxText:16*1024*1024,maxLines:150_000}:undefined;
    const sections=validateSections(a[0],limits),html=documentHtml(sections,limits);
    const maxHtml=current.format==='epub'?20*1024*1024:512*1024;
    if(Buffer.byteLength(html)>maxHtml)throw Error('Conteúdo PDF excede limite de preparação.');
    const bytes=await printPdf(html);
    if(!Buffer.isBuffer(bytes)||bytes.length>64*1024*1024||!bytes.subarray(0,8).toString().startsWith('%PDF-'))throw Error('PDF gerado inválido.');
    const valid=()=>token===generation&&source===current;
    if(!valid()||!authorized(e,getWindow()))return fail('Conversão cancelada.');
    return await save(e,bytes,'pdf',valid);
   }catch(e){return fail(e.message);}finally{busy=false;}
  },
  async export(e,...a){
   if(!auth(e,a,2)||typeof a[0]!=='string'||!hasPdf(a[0]))return fail('PDF não autorizado ou fechado.');
   busy=true;const token=generation;
   try{const j=a[1],bytes=j?.format==='epub'?require('./epub-conversion.cjs').makeEpub(j):makeOffice(j);return await save(e,bytes,j.format,()=>generation===token&&hasPdf(a[0]));}
   catch(e){return fail(e.message);}finally{busy=false;}
  },
  clear(e,...a){if(!authorized(e,getWindow())||a.length)return fail('Solicitação inválida.');reset();return ok(null);}
 };
}
module.exports={createOfficeService};
