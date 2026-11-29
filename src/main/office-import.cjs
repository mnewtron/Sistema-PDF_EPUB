'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),yauzl=require('yauzl');
const {TextDecoder}=require('node:util');
const MiB=1024*1024,MAX_SOURCE=25*MiB,MAX_XML=2*MiB,MAX_XML_TOTAL=8*MiB,MAX_EXPANDED=100*MiB,MAX_ENTRIES=3000;
const extensions=['docx','xlsx','pptx','html','htm','epub'];
const wanted=n=>n==='[Content_Types].xml'||n==='word/document.xml'||n==='word/settings.xml'||n==='xl/workbook.xml'||n==='xl/_rels/workbook.xml.rels'||n==='xl/sharedStrings.xml'||/^xl\/worksheets\/sheet\d+\.xml$/.test(n)||n==='ppt/presentation.xml'||n==='ppt/_rels/presentation.xml.rels'||/^ppt\/slides\/slide\d+\.xml$/.test(n);
function decode(bytes){return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
function archive(bytes,format){
 return new Promise((resolve,reject)=>{
  if(!Buffer.isBuffer(bytes)||bytes.length<4||bytes.length>MAX_SOURCE)return reject(Error('Arquivo Office inválido ou acima de 25 MiB.'));
  yauzl.fromBuffer(bytes,{lazyEntries:true,validateEntrySizes:true,strictFileNames:true},(err,z)=>{
   if(err)return reject(Error('Arquivo Office inválido ou protegido.'));
   let done=false,count=0,total=0,xmlTotal=0;
   const names=new Set(),parts=Object.create(null);
   const fail=message=>{if(done)return;done=true;z.close();reject(Error(message));};
   z.on('error',()=>fail('ZIP Office inválido.'));
   z.on('end',()=>{
    if(done)return;
    const required={docx:'word/document.xml',xlsx:'xl/workbook.xml',pptx:'ppt/presentation.xml'}[format];
    const ct=parts['[Content_Types].xml'];
    if(!ct||!parts[required]||/macroEnabled|vbaProject|activeX|oleObject/i.test(ct))return fail('Formato, conteúdo ativo ou proteção não suportados.');
    done=true;resolve(parts);
   });
   z.on('entry',e=>{
    const n=e.fileName,lower=n.toLowerCase();
    if(++count>MAX_ENTRIES||(total+=e.uncompressedSize)>MAX_EXPANDED||n.length>320||n.includes('\\')||n.includes('\0')||n.startsWith('/')||/^[a-z]:/i.test(n)||n.split('/').includes('..')||names.has(lower))return fail('Estrutura Office inválida ou excede limites.');
    names.add(lower);
    if(e.generalPurposeBitFlag&1||/vbaproject|vbadata|activex|\/embeddings\/|\/externallinks\/|encrypt(ed|ion)|customui|\/macrosheets\//i.test(n))return fail('Arquivo criptografado ou conteúdo ativo bloqueado.');
    if(!wanted(n)){z.readEntry();return;}
    if(e.uncompressedSize>MAX_XML||(xmlTotal+=e.uncompressedSize)>MAX_XML_TOTAL)return fail('XML Office excede limites.');
    z.openReadStream(e,(error,s)=>{
     if(error)return fail('Entrada Office inválida.');
     let size=0;const chunks=[];
     s.on('error',()=>fail('XML Office inválido.'));
     s.on('data',chunk=>{size+=chunk.length;if(size>e.uncompressedSize||size>MAX_XML){s.destroy();fail('XML Office excede limites.');}else chunks.push(chunk);});
     s.on('end',()=>{if(done)return;try{if(size!==e.uncompressedSize)throw Error();const value=decode(Buffer.concat(chunks));if(/<!DOCTYPE|<!ENTITY/i.test(value))return fail('DTD/entidades externas bloqueadas.');parts[n]=value;z.readEntry();}catch{return fail('XML inválido ou codificação não suportada.');}});
    });
   });
   if(z.entryCount>MAX_ENTRIES)return fail('Arquivo Office com entradas demais.');
   z.readEntry();
  });
 });
}
async function readSource(file){
 if(typeof file!=='string'||!path.isAbsolute(file)||file.startsWith('\\\\')||file.startsWith('//'))throw Error('Selecione arquivo local.');
 const format=path.extname(file).toLowerCase().slice(1);
 if(!extensions.includes(format))throw Error('Use DOCX, XLSX, PPTX, EPUB ou HTML/HTM; formatos antigos e macros não suportados.');
 const st=await fs.lstat(file);
 if(!st.isFile()||st.isSymbolicLink()||st.size<1||st.size>MAX_SOURCE)throw Error('Arquivo inválido ou acima de 25 MiB.');
 const h=await fs.open(file,'r');
 let bytes;
 try{
  const s=await h.stat();if(!s.isFile()||s.ino!==st.ino||s.dev!==st.dev||s.size!==st.size||s.mtimeMs!==st.mtimeMs)throw Error('Arquivo alterado.');
  bytes=Buffer.alloc(s.size);let n=0;while(n<bytes.length){const r=await h.read(bytes,n,bytes.length-n,n);if(!r.bytesRead)throw Error('Arquivo alterado.');n+=r.bytesRead;}
  const after=await h.stat();if(after.size!==s.size||after.mtimeMs!==s.mtimeMs)throw Error('Arquivo alterado.');
 }finally{await h.close();}
 const name=path.basename(file).slice(0,200);
 if(format==='html'||format==='htm'){
  if(bytes.length>MAX_XML)throw Error('HTML excede 2 MiB.');
  return {name,format:'html',parts:{html:decode(bytes)}};
 }
 if(format==='epub')return {name,format,parts:await require('./epub-conversion.cjs').epubParts(bytes)};
 return {name,format,parts:await archive(bytes,format)};
}
module.exports={archive,readSource,extensions};
