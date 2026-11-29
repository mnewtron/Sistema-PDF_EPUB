'use strict';
const fs=require('node:fs'),path=require('node:path');
const {authorized}=require('./preferences-ipc.cjs');
const {pngInfo,jpegInfo}=require('./pdf-images.cjs');
const {validateDestination,publishText}=require('./ocr-batch.cjs');
const {writeNew}=require('./notebook.cjs');
const MAX_BYTES=64*1024*1024,MAX_TEXT=8*1024*1024,MAX_PIXELS=64_000_000;
function validateJob(job){
 if(!job||typeof job!=='object'||Array.isArray(job))throw Error('Solicitação de conversão inválida.');
 if(job.format==='txt'){
  if(Object.keys(job).length!==3||typeof job.text!=='string'||!job.text.trim()||Buffer.byteLength(job.text)>MAX_TEXT-3||!Number.isInteger(job.pages)||job.pages<1||job.pages>200)throw Error('Texto ou quantidade de páginas inválida.');
  return {format:'txt',bytes:Buffer.from('\uFEFF'+job.text,'utf8'),pages:job.pages};
 }
 if(Object.keys(job).length!==2||!['png','jpeg'].includes(job.format)||!Array.isArray(job.images)||job.images.length<1||job.images.length>25)throw Error('Solicitação de imagens inválida.');
 let size=0,pixels=0,last=0;
 const images=job.images.map(i=>{
  if(!i||Object.keys(i).length!==2||!Number.isSafeInteger(i.page)||i.page<=last||i.page>99999999||!(i.bytes instanceof Uint8Array)||!i.bytes.length)throw Error('Página de imagem inválida.');
  last=i.page;size+=i.bytes.byteLength;if(size>MAX_BYTES)throw Error('Limite de bytes excedido.');
  const bytes=Buffer.from(i.bytes.buffer,i.bytes.byteOffset,i.bytes.byteLength);
  const {width,height}=job.format==='png'?pngInfo(bytes):jpegInfo(bytes);
  if(job.format==='png'&&!bytes.subarray(-12).equals(Buffer.from('0000000049454e44ae426082','hex')))throw Error('PNG incompleto.');
  if(job.format==='jpeg'&&(bytes.at(-2)!==255||bytes.at(-1)!==217))throw Error('JPEG incompleto.');
  pixels+=width*height;if(width>8192||height>8192||width*height>16_000_000||pixels>MAX_PIXELS)throw Error('Limite de dimensões excedido.');
  return {page:i.page,bytes};
 });
 return {format:job.format,images,pages:images.length};
}
function safeFolder(folder,root){
 if(typeof folder!=='string'||!path.isAbsolute(folder))throw Error('Pasta inválida.');
 // Reuse the same containment and symlink checks as TXT output, without writing.
 validateDestination(path.join(folder,'.mr-'+require('node:crypto').randomUUID()+'.txt'),'.txt',root);
 return fs.realpathSync(folder);
}
async function publishImages(folder,job,root){
 const parent=safeFolder(folder,root),ext=job.format==='png'?'png':'jpg';
 const dest=fs.mkdtempSync(path.join(parent,'MarcialReader_paginas_'));
 const written=[];
 try{
  for(const i of job.images){
   const file=path.join(dest,'pagina-'+String(i.page).padStart(6,'0')+'.'+ext);
   validateDestination(file,'.'+ext,root);await writeNew(file,i.bytes,ext);written.push(file);
  }
  return path.basename(dest);
 }catch(e){for(const file of written)try{fs.unlinkSync(file);}catch{}try{fs.rmdirSync(dest);}catch{}throw e;}
}
function createConversionService({getWindow,hasPdf,dialog,documents=()=>undefined,projectRoot=path.resolve(__dirname,'../..')}){
 let busy=false;
 return async(e,...args)=>{
  const fail=error=>({ok:false,error}),ok=value=>({ok:true,value});
  const stillOpen=()=>authorized(e,getWindow())&&typeof args[0]==='string'&&hasPdf(args[0]);
  if(args.length!==2||!stillOpen())return fail('PDF não autorizado ou fechado.');
  if(busy)return fail('Já existe uma conversão em andamento.');
  let job;try{job=args[1]?.format==='pdfa'?require('./pdfa-conversion.cjs').makePdfa(args[1],validateJob):validateJob(args[1]);}catch(err){return fail(err.message);}
  busy=true;
  try{
   const dir=documents(),ext=job.format==='txt'?'txt':job.format==='png'?'png':job.format==='pdfa'?'pdf':'jpg';
   const multi=!['txt','pdfa'].includes(job.format)&&job.pages>1;
   if(multi){
    const choice=await dialog.showOpenDialog(getWindow(),{title:'Escolher pasta para exportação de páginas',defaultPath:dir,properties:['openDirectory']});
    if(choice.canceled)return ok({canceled:true});
    if(!stillOpen())throw Error('Conversão cancelada.');
    if(!Array.isArray(choice.filePaths)||choice.filePaths.length!==1)throw Error('Pasta inválida.');
    const name=await publishImages(choice.filePaths[0],job,projectRoot);return ok({canceled:false,name,pages:job.pages});
   }
   const filename=job.format==='txt'?'MarcialReader_texto.txt':job.format==='pdfa'?'MarcialReader_PDF-A_candidato.pdf':'MarcialReader_pagina-'+job.images[0].page+'.'+ext;
   const choice=await dialog.showSaveDialog(getWindow(),{title:'Salvar conversão como',defaultPath:dir?path.join(dir,filename):filename,filters:[{name:ext.toUpperCase(),extensions:[ext]}]});
   if(choice.canceled)return ok({canceled:true});
   if(!stillOpen())throw Error('Conversão cancelada.');
   if(job.format==='txt')publishText(choice.filePath,job.bytes,projectRoot);
   else{validateDestination(choice.filePath,'.'+ext,projectRoot);await writeNew(choice.filePath,job.format==='pdfa'?job.bytes:job.images[0].bytes,ext);}
   return ok({canceled:false,name:path.basename(choice.filePath),pages:job.pages});
  }catch(err){return fail(err.code==='EEXIST'?'Já existe um arquivo com esse nome.':String(err.message||'Falha na conversão.').slice(0,200));}
  finally{busy=false;}
 };
}
module.exports={validateJob,safeFolder,publishImages,createConversionService};
