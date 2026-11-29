'use strict';
// F6-05C: no native conversion executable, external resource or extraction to disk.
const {randomUUID}=require('node:crypto'),{TextDecoder}=require('node:util');
const {zip}=require('./notebook.cjs'),{validateSections}=require('./office-documents.cjs');
const {validateArchive}=require('./epub-archive.cjs');
const xml='<?xml version="1.0" encoding="UTF-8"?>';
const escape=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
function makeEpub(job){
 if(!job||Object.keys(job).sort().join(',')!=='format,sections'||job.format!=='epub')throw Error('Solicitação EPUB inválida.');
 const sections=validateSections(job.sections),id='urn:uuid:'+randomUUID(),title='MarcialReader — PDF convertido',date=new Date().toISOString().replace(/\.\d{3}Z$/,'Z');
 const names=sections.map((_,i)=>'chapter'+(i+1)+'.xhtml');
 const page=(t,body)=>xml+'<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="pt-BR" lang="pt-BR"><head><title>'+escape(t)+'</title></head><body>'+body+'</body></html>';
 const entries=[['mimetype','application/epub+zip'],['META-INF/container.xml',xml+'<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="EPUB/package.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'],
 ['EPUB/package.opf',xml+'<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book-id" xml:lang="pt-BR"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="book-id">'+id+'</dc:identifier><dc:title>'+title+'</dc:title><dc:language>pt-BR</dc:language><meta property="dcterms:modified">'+date+'</meta></metadata><manifest><item id="nav" href="nav.xhtml" properties="nav" media-type="application/xhtml+xml"/>'+names.map((n,i)=>'<item id="c'+i+'" href="'+n+'" media-type="application/xhtml+xml"/>').join('')+'</manifest><spine>'+names.map((_,i)=>'<itemref idref="c'+i+'"/>').join('')+'</spine></package>'],
 ['EPUB/nav.xhtml',page('Sumário','<nav epub:type="toc"><h1>Sumário</h1><ol>'+sections.map((s,i)=>'<li><a href="'+names[i]+'">'+escape(s.title)+'</a></li>').join('')+'</ol></nav>')]];
 sections.forEach((s,i)=>entries.push(['EPUB/'+names[i],page(s.title,'<h1>'+escape(s.title)+'</h1>'+s.lines.map(l=>'<p>'+escape(l)+'</p>').join(''))]));
 return zip(entries);
}
async function epubParts(bytes){
 await validateArchive(bytes); // Includes DRM, unsafe names, duplicate entry, and expansion checks.
 const yauzl=require('yauzl'),maxPart=2*1024*1024,maxAll=8*1024*1024;
 return new Promise((resolve,reject)=>yauzl.fromBuffer(bytes,{lazyEntries:true,validateEntrySizes:true,strictFileNames:true},(error,z)=>{
  if(error)return reject(Error('EPUB inválido.'));
  const parts=Object.create(null),names=new Set();let total=0,done=false;
  const fail=m=>{if(done)return;done=true;z.close();reject(Error(m));};
  z.on('error',()=>fail('ZIP EPUB inválido.'));
  z.on('end',()=>{if(!done){done=true;resolve(parts);}});
  z.on('entry',e=>{
   const n=e.fileName,lower=n.toLowerCase();
   if(names.has(lower)||n.length>320)return fail('Nome EPUB duplicado ou inválido.');names.add(lower);
   if(/\.(js|mjs)$/i.test(n))return fail('EPUB com conteúdo ativo bloqueado.');
   if(!/\.(opf|xhtml|html|htm|xml)$/i.test(n)){z.readEntry();return;}
   if(e.uncompressedSize>maxPart||(total+=e.uncompressedSize)>maxAll)return fail('XML EPUB excede os limites.');
   z.openReadStream(e,(err,s)=>{
    if(err)return fail('Entrada EPUB inválida.');
    const chunks=[];let size=0;
    s.on('error',()=>fail('Entrada EPUB inválida.'));
    s.on('data',c=>{size+=c.length;if(size>e.uncompressedSize||size>maxPart){s.destroy();fail('Entrada EPUB excede limites.');}else chunks.push(c);});
    s.on('end',()=>{if(done)return;try{
     if(size!==e.uncompressedSize)throw Error();
     const value=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));
     if(/<!DOCTYPE|<!ENTITY/i.test(value))return fail('DTD/entidades EPUB bloqueadas.');
     parts[n]=value;z.readEntry();
    }catch{fail('EPUB não UTF-8 ou inválido.');}});
   });
  });
  z.readEntry();
 }));
}
module.exports={makeEpub,epubParts};
