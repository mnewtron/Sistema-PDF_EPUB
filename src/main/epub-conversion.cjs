'use strict';
// F6-05C / MEL-03: no native conversion executable, external resource or extraction to disk.
// Supports full-book EPUB 3 conversion with structured paragraphs, headings, italics/bold, and embedded images.
const {randomUUID}=require('node:crypto'),{TextDecoder}=require('node:util');
const {zip}=require('./notebook.cjs');
const {validateArchive}=require('./epub-archive.cjs');
const xml='<?xml version="1.0" encoding="UTF-8"?>';
const CONTROL_CHARS=/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff\ufffe\uffff]/u;
const MAX_EPUB_SECTIONS=4000,MAX_EPUB_TEXT=32*1024*1024,MAX_EPUB_BLOCKS=250_000,MAX_EPUB_IMAGES=1000,MAX_EPUB_IMAGE_BYTES=48*1024*1024,MAX_LINE_LEN=32767;
const escape=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');

const EPUB_CSS=[
 'body{font-family:"Segoe UI Light","Segoe UI",Georgia,serif;line-height:1.6;margin:1.2em;font-weight:300;}',
 'h1,h2{font-weight:400;line-height:1.28;margin:1em 0 .6em;page-break-after:avoid;}',
 'h1{font-size:1.35em;}h2{font-size:1.18em;font-style:italic;}',
 'p{margin:0 0 .85em;text-indent:1.5em;text-align:justify;hyphens:auto;}',
 'h1+p,h2+p,figure+p{text-indent:0;}',
 'em,i{font-style:italic;}strong,b{font-weight:600;}',
 'figure.pdf-image{margin:.9em 0;text-align:center;page-break-inside:avoid;}',
 'figure.pdf-image img{max-width:100%;height:auto;display:block;margin:0 auto;}'
].join('\n');

function validImageBytes(bytes,mediaType){
 if(!(bytes instanceof Uint8Array)&&!Buffer.isBuffer(bytes))return false;
 const b=Buffer.isBuffer(bytes)?bytes:Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(b.length<16||b.length>8*1024*1024)return false;
 if(mediaType==='image/jpeg')return b[0]===0xff&&b[1]===0xd8&&b[2]===0xff;
 if(mediaType==='image/png')return b.length>=8&&b[0]===0x89&&b[1]===0x50&&b[2]===0x4e&&b[3]===0x47&&b[4]===0x0d&&b[5]===0x0a&&b[6]===0x1a&&b[7]===0x0a;
 return false;
}

function validateEpubSections(sections){
 if(!Array.isArray(sections)||sections.length<1||sections.length>MAX_EPUB_SECTIONS)throw Error('Selecione até '+MAX_EPUB_SECTIONS+' seções/páginas para EPUB.');
 let textBytes=0,blockCount=0,imageCount=0,imageBytes=0,hasContent=false;
 const usedImageIds=new Set();
 const result=sections.map((s,idx)=>{
  if(!s||typeof s!=='object'||Array.isArray(s))throw Error('Seção EPUB inválida.');
  const keys=Object.keys(s);
  if(keys.some(k=>!['title','lines','blocks','images'].includes(k)))throw Error('Seção EPUB com campos não permitidos.');
  if(typeof s.title!=='string'||!s.title.trim()||s.title.length>200||CONTROL_CHARS.test(s.title))throw Error('Título de seção EPUB inválido.');
  textBytes+=Buffer.byteLength(s.title);
  const blocks=[];
  if(Array.isArray(s.blocks)){
   for(const b of s.blocks){
    if(!b||typeof b!=='object'||Array.isArray(b)||!['h1','h2','p'].includes(b.kind)||!Array.isArray(b.runs)||!b.runs.length)throw Error('Bloco EPUB inválido.');
    blockCount++;if(blockCount>MAX_EPUB_BLOCKS)throw Error('EPUB excede o limite de blocos.');
    const runs=[];
    for(const r of b.runs){
     if(!r||typeof r!=='object'||Array.isArray(r)||typeof r.text!=='string'||r.text.length>MAX_LINE_LEN||CONTROL_CHARS.test(r.text))throw Error('Trecho EPUB inválido.');
     if((r.italic!==undefined&&typeof r.italic!=='boolean')||(r.bold!==undefined&&typeof r.bold!=='boolean'))throw Error('Estilo EPUB inválido.');
     textBytes+=Buffer.byteLength(r.text);
     if(textBytes>MAX_EPUB_TEXT)throw Error('Conteúdo excede o limite de 32 MiB de texto para EPUB.');
     if(r.text.trim())hasContent=true;
     runs.push({text:r.text,italic:Boolean(r.italic),bold:Boolean(r.bold)});
    }
    blocks.push({kind:b.kind,runs});
   }
  }else if(Array.isArray(s.lines)){
   for(const l of s.lines){
    if(typeof l!=='string'||l.length>MAX_LINE_LEN||CONTROL_CHARS.test(l))throw Error('Linha EPUB inválida ou muito longa.');
    blockCount++;if(blockCount>MAX_EPUB_BLOCKS)throw Error('EPUB excede o limite de linhas.');
    textBytes+=Buffer.byteLength(l);
    if(textBytes>MAX_EPUB_TEXT)throw Error('Conteúdo excede o limite de 32 MiB de texto para EPUB.');
    if(l.trim())hasContent=true;
    blocks.push({kind:'p',runs:[{text:l,italic:false,bold:false}]});
   }
  }else{
   throw Error('Seção EPUB sem conteúdo.');
  }
  const images=[];
  if(s.images!==undefined){
   if(!Array.isArray(s.images))throw Error('Lista de imagens EPUB inválida.');
   for(const img of s.images){
    if(!img||typeof img!=='object'||Array.isArray(img))throw Error('Imagem EPUB inválida.');
    if(!['image/jpeg','image/png'].includes(img.mediaType)||!validImageBytes(img.bytes,img.mediaType))throw Error('Formato de imagem EPUB inválido.');
    const rawId=typeof img.id==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(img.id)?img.id:'img_'+idx+'_'+imageCount;
    const id=usedImageIds.has(rawId)?rawId+'_'+imageCount:rawId;
    usedImageIds.add(id);
    const buf=Buffer.isBuffer(img.bytes)?img.bytes:Buffer.from(img.bytes.buffer,img.bytes.byteOffset,img.bytes.byteLength);
    imageCount++;imageBytes+=buf.length;
    if(imageCount>MAX_EPUB_IMAGES||imageBytes>MAX_EPUB_IMAGE_BYTES)throw Error('Imagens excedem o limite por EPUB.');
    const alt=typeof img.alt==='string'&&!CONTROL_CHARS.test(img.alt)?img.alt.slice(0,200):'Imagem';
    hasContent=true;
    images.push({id,mediaType:img.mediaType,ext:img.mediaType==='image/png'?'png':'jpg',bytes:buf,alt});
   }
  }
  return {title:s.title,blocks,images};
 });
 if(!hasContent)throw Error('Nenhum texto ou imagem extraível.');
 return result;
}

function renderRun(r){
 const t=escape(r.text);
 if(r.bold&&r.italic)return '<strong><em>'+t+'</em></strong>';
 if(r.bold)return '<strong>'+t+'</strong>';
 if(r.italic)return '<em>'+t+'</em>';
 return t;
}

function makeEpub(job){
 if(!job||typeof job!=='object'||Array.isArray(job)||job.format!=='epub')throw Error('Solicitação EPUB inválida.');
 const keys=Object.keys(job);
 if(keys.some(k=>!['format','sections','title'].includes(k))||!('sections' in job))throw Error('Solicitação EPUB inválida.');
 if(job.title!==undefined&&(typeof job.title!=='string'||job.title.length>300||CONTROL_CHARS.test(job.title)))throw Error('Título EPUB inválido.');
 const sections=validateEpubSections(job.sections),id='urn:uuid:'+randomUUID();
 const title=(job.title&&job.title.trim())?job.title.trim():'MarcialReader — PDF convertido';
 const date=new Date().toISOString().replace(/\.\d{3}Z$/,'Z');
 const names=sections.map((_,i)=>'chapter'+(i+1)+'.xhtml');
 const allImages=sections.flatMap(s=>s.images);
 const page=(t,body)=>xml+'<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="pt-BR" lang="pt-BR"><head><title>'+escape(t)+'</title><link rel="stylesheet" type="text/css" href="style.css"/></head><body>'+body+'</body></html>';
 const manifestItems=[
  '<item id="nav" href="nav.xhtml" properties="nav" media-type="application/xhtml+xml"/>',
  '<item id="style" href="style.css" media-type="text/css"/>',
  ...names.map((n,i)=>'<item id="c'+i+'" href="'+n+'" media-type="application/xhtml+xml"/>'),
  ...allImages.map(img=>'<item id="'+img.id+'" href="images/'+img.id+'.'+img.ext+'" media-type="'+img.mediaType+'"/>')
 ].join('');
 const entries=[
  ['mimetype','application/epub+zip'],
  ['META-INF/container.xml',xml+'<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="EPUB/package.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'],
  ['EPUB/package.opf',xml+'<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book-id" xml:lang="pt-BR"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="book-id">'+id+'</dc:identifier><dc:title>'+escape(title)+'</dc:title><dc:language>pt-BR</dc:language><meta property="dcterms:modified">'+date+'</meta></metadata><manifest>'+manifestItems+'</manifest><spine>'+names.map((_,i)=>'<itemref idref="c'+i+'"/>').join('')+'</spine></package>'],
  ['EPUB/style.css',EPUB_CSS],
  ['EPUB/nav.xhtml',page('Sumário','<nav epub:type="toc"><h1>Sumário</h1><ol>'+sections.map((s,i)=>'<li><a href="'+names[i]+'">'+escape(s.title)+'</a></li>').join('')+'</ol></nav>')]
 ];
 sections.forEach((s,i)=>{
  const blocksHtml=s.blocks.map(b=>'<'+b.kind+'>'+b.runs.map(renderRun).join('')+'</'+b.kind+'>').join('');
  const imgsHtml=s.images.map(img=>'<figure class="pdf-image"><img src="images/'+img.id+'.'+img.ext+'" alt="'+escape(img.alt)+'"/></figure>').join('');
  const hasTopHeading=s.blocks[0]&&(s.blocks[0].kind==='h1'||s.blocks[0].kind==='h2');
  entries.push(['EPUB/'+names[i],page(s.title,(hasTopHeading?'':'<h1>'+escape(s.title)+'</h1>')+blocksHtml+imgsHtml)]);
 });
 for(const img of allImages)entries.push(['EPUB/images/'+img.id+'.'+img.ext,img.bytes]);
 return zip(entries);
}

const SAFE_DOCTYPE=/<!DOCTYPE\s+(?:html(?:\s+PUBLIC\s+["']-\/\/W3C\/\/DTD\s+(?:XHTML|HTML)[^"']*["'](?:\s+["']https?:\/\/www\.w3\.org\/[^"']*["'])?)?|ncx\s+PUBLIC\s+["']-\/\/NISO\/\/DTD\s+ncx[^"']*["'](?:\s+["']https?:\/\/www\.daisy\.org\/[^"']*["'])?)\s*>/gi;

async function epubParts(bytes){
 await validateArchive(bytes); // Includes DRM, unsafe names, duplicate entry, and expansion checks.
 const yauzl=require('yauzl'),maxPart=4*1024*1024,maxAll=40*1024*1024;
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
   if(!/\.(opf|xhtml|html|htm|xml|ncx)$/i.test(n)){z.readEntry();return;}
   if(e.uncompressedSize>maxPart||(total+=e.uncompressedSize)>maxAll)return fail('XML EPUB excede os limites.');
   z.openReadStream(e,(err,s)=>{
    if(err)return fail('Entrada EPUB inválida.');
    const chunks=[];let size=0;
    s.on('error',()=>fail('Entrada EPUB inválida.'));
    s.on('data',c=>{size+=c.length;if(size>e.uncompressedSize||size>maxPart){s.destroy();fail('Entrada EPUB excede limites.');}else chunks.push(c);});
    s.on('end',()=>{if(done)return;try{
     if(size!==e.uncompressedSize)throw Error();
     const rawValue=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));
     const value=rawValue.replace(SAFE_DOCTYPE,'');
     if(/<!DOCTYPE|<!ENTITY/i.test(value))return fail('DTD/entidades EPUB bloqueadas.');
     parts[n]=value;z.readEntry();
    }catch{fail('EPUB não UTF-8 ou inválido.');}});
   });
  });
  z.readEntry();
 }));
}
module.exports={makeEpub,epubParts,validateEpubSections};
