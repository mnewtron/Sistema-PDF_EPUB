import {AnnotationMode,OPS} from 'pdfjs-dist';
import type {PDFDocumentProxy,PDFPageProxy} from 'pdfjs-dist';
import type {EpubExportImage,EpubExportSection} from '../../shared/contracts';
import type {EpubBook,EpubChapter,EpubToc} from '../epub/epub-engine';
import {outline} from './pdf-engine';
import {blocksFromOcrText,buildEpubBlocks,canConvert,groupPagesIntoChapters,hasUnmappedGlyphs,imageDimensions,isCorruptedText,textFromItems,MAX_EPUB_PAGES,MAX_IMAGE_BYTES,MAX_TEXT_BYTES,MAX_TOTAL_PIXELS,type ConvertFormat,type ExtractedPdfPage} from './conversion-model';
export async function prepareConversion(doc:PDFDocumentProxy,pages:number[],format:Extract<ConvertFormat,'txt'|'png'|'jpeg'>,dpi:number,signal:AbortSignal,progress:(done:number)=>void){
 if(!canConvert(await doc.getPermissions()))throw Error('PDF protegido: conversão indisponível.');
 signal.throwIfAborted();
 let total=0,pixels=0,empty=0;
 const images:{page:number;bytes:Uint8Array}[]=[],texts:string[]=[];
 for(const n of pages){
  signal.throwIfAborted();
  const page=await doc.getPage(n);
  signal.throwIfAborted();
  if(format==='txt'){
   const content=await page.getTextContent();
   signal.throwIfAborted();
   const t=textFromItems(content.items);
   if(!t)empty++;
   const section='Página '+n+'\n'+(t||'[Sem texto extraível nesta página; OCR necessário.]')+'\n\n';
   total+=new TextEncoder().encode(section).length;
   if(total>MAX_TEXT_BYTES-3)throw Error('Texto excede o limite por exportação; selecione menos páginas.');
   texts.push(section);
  }else{
   const vp=page.getViewport({scale:1}),d=imageDimensions(vp.width,vp.height,dpi);
   pixels+=d.pixels;
   if(pixels>MAX_TOTAL_PIXELS)throw Error('Limite de pixels por exportação excedido. Reduza o intervalo ou a resolução.');
   const canvas=document.createElement('canvas');canvas.width=d.w;canvas.height=d.h;
   let cancel:()=>void=()=>{};
   try{
    const task=page.render({canvas,viewport:page.getViewport({scale:d.scale}),intent:'display',annotationMode:AnnotationMode.ENABLE,background:'#ffffff'});
    cancel=()=>task.cancel();signal.addEventListener('abort',cancel,{once:true});
    await task.promise;signal.throwIfAborted();
    const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Falha ao gerar imagem.')),format==='png'?'image/png':'image/jpeg',0.92));
    signal.throwIfAborted();total+=blob.size;
    if(total>MAX_IMAGE_BYTES)throw Error('Limite de bytes por exportação excedido. Selecione menos páginas.');
    images.push({page:n,bytes:new Uint8Array(await blob.arrayBuffer())});
   }finally{signal.removeEventListener('abort',cancel);canvas.width=0;canvas.height=0;}
  }
  progress(texts.length+images.length);
 }
 signal.throwIfAborted();
 if(format==='txt'&&empty===pages.length)throw Error('Nenhuma página selecionada contém texto extraível. PDF digitalizado precisa de OCR.');
 return format==='txt'?{format,text:texts.join(''),pages:pages.length,empty}:{format,images};
}

export async function prepareOfficeSections(doc:PDFDocumentProxy,pages:number[],signal:AbortSignal,progress:(done:number)=>void){
 if(!canConvert(await doc.getPermissions()))throw Error('PDF protegido: conversão indisponível.');
 const sections:{title:string;lines:string[]}[]=[];let bytes=0,lines=0,withText=0;
 for(const n of pages){
  signal.throwIfAborted();const page=await doc.getPage(n);const content=await page.getTextContent();signal.throwIfAborted();
  const text=textFromItems(content.items).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff\ufffe\uffff]/gu,'');
  if(text.trim())withText++;
  const title='Página '+n,rows=(text||'[Sem texto extraível; OCR necessário.]').split('\n');
  bytes+=new TextEncoder().encode(title+rows.join('\n')).length;lines+=rows.length;
  if(bytes>512*1024||lines>4000||rows.some(l=>l.length>32767))throw Error('Conteúdo excede o limite da conversão Office; selecione menos páginas.');
  sections.push({title,lines:rows});progress(sections.length);
 }
 signal.throwIfAborted();if(!withText)throw Error('Nenhuma página contém texto extraível. PDF digitalizado precisa de OCR.');
 return sections;
}

type PdfImageObj={width?:number;height?:number;data?:Uint8Array|Uint8ClampedArray;kind?:number;bitmap?:ImageBitmap};

async function encodePdfImage(raw:PdfImageObj):Promise<{mediaType:'image/jpeg'|'image/png';bytes:Uint8Array}|null>{
 if(!raw||typeof raw!=='object')return null;
 const w=Number(raw.width??raw.bitmap?.width??0),h=Number(raw.height??raw.bitmap?.height??0);
 if(!Number.isFinite(w)||!Number.isFinite(h)||w<16||h<16||w>4096||h>4096||w*h>12_000_000)return null;
 const maxDim=1600;
 const scale=Math.min(1,maxDim/Math.max(w,h));
 const cw=Math.max(1,Math.round(w*scale)),ch=Math.max(1,Math.round(h*scale));
 const canvas=document.createElement('canvas');canvas.width=cw;canvas.height=ch;
 const ctx=canvas.getContext('2d');if(!ctx)return null;
 try{
  if(raw.bitmap){
   ctx.fillStyle='#ffffff';ctx.fillRect(0,0,cw,ch);
   ctx.drawImage(raw.bitmap,0,0,cw,ch);
  }else if(raw.data&&raw.data.length){
   const src=document.createElement('canvas');src.width=w;src.height=h;
   const sctx=src.getContext('2d');if(!sctx)return null;
   const imgData=sctx.createImageData(w,h),dst=imgData.data,srcBytes=raw.data,pixels=w*h;
   if(srcBytes.length>=pixels*4){
    dst.set(srcBytes.subarray(0,pixels*4));
   }else if(srcBytes.length>=pixels*3){
    for(let i=0,j=0;i<pixels;i++,j+=3){const o=i*4;dst[o]=srcBytes[j];dst[o+1]=srcBytes[j+1];dst[o+2]=srcBytes[j+2];dst[o+3]=255;}
   }else if(srcBytes.length>=pixels){
    for(let i=0;i<pixels;i++){const o=i*4,v=srcBytes[i];dst[o]=v;dst[o+1]=v;dst[o+2]=v;dst[o+3]=255;}
   }else{
    return null;
   }
   sctx.putImageData(imgData,0,0);
   ctx.fillStyle='#ffffff';ctx.fillRect(0,0,cw,ch);
   ctx.drawImage(src,0,0,cw,ch);
   src.width=0;src.height=0;
  }else{
   return null;
  }
  const mediaType:'image/jpeg'|'image/png'=w*h<=160_000?'image/png':'image/jpeg';
  const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(b=>resolve(b),mediaType,0.85));
  if(!blob||blob.size<64||blob.size>4*1024*1024)return null;
  return {mediaType,bytes:new Uint8Array(await blob.arrayBuffer())};
 }finally{
  canvas.width=0;canvas.height=0;
 }
}

async function resolvePageObject(store:{has:(k:string)=>boolean;get:(k:string,cb?:(v:unknown)=>void)=>unknown},name:string):Promise<unknown>{
 if(!store||typeof store.get!=='function')return null;
 try{
  if(typeof store.has==='function'&&store.has(name))return store.get(name);
 }catch{}
 return await new Promise<unknown>(resolve=>{
  const timer=setTimeout(()=>resolve(null),400);
  try{store.get(name,val=>{clearTimeout(timer);resolve(val);});}
  catch{clearTimeout(timer);resolve(null);}
 });
}

async function extractPageImages(page:PDFPageProxy,opList:{fnArray:number[];argsArray:unknown[]},pageNumber:number,budget:{count:number;bytes:number},signal:AbortSignal):Promise<EpubExportImage[]>{
 const out:EpubExportImage[]=[];
 const seen=new Set<string>();
 const MAX_IMAGES=1000,MAX_IMG_BYTES=44*1024*1024;
 for(let i=0;i<opList.fnArray.length;i++){
  if(budget.count>=MAX_IMAGES||budget.bytes>=MAX_IMG_BYTES)break;
  signal.throwIfAborted();
  const fn=opList.fnArray[i],args=opList.argsArray[i] as unknown[]|undefined;
  let raw:PdfImageObj|null=null;
  if((fn===OPS.paintImageXObject||fn===OPS.paintImageXObjectRepeat)&&typeof args?.[0]==='string'){
   const key=args[0];if(seen.has(key))continue;seen.add(key);
   const store=key.startsWith('g_')?(page.commonObjs as unknown as {has:(k:string)=>boolean;get:(k:string,cb?:(v:unknown)=>void)=>unknown}):(page.objs as unknown as {has:(k:string)=>boolean;get:(k:string,cb?:(v:unknown)=>void)=>unknown});
   raw=(await resolvePageObject(store,key)) as PdfImageObj|null;
  }else if(fn===OPS.paintInlineImageXObject&&args?.[0]&&typeof args[0]==='object'){
   raw=args[0] as PdfImageObj;
  }else{
   continue;
  }
  const encoded=raw?await encodePdfImage(raw):null;
  if(!encoded||budget.bytes+encoded.bytes.length>MAX_IMG_BYTES)continue;
  budget.count++;budget.bytes+=encoded.bytes.length;
  out.push({id:'img_p'+pageNumber+'_'+budget.count,mediaType:encoded.mediaType,bytes:encoded.bytes,alt:'Imagem da página '+pageNumber});
 }
 return out;
}

export async function prepareEpubSections(doc:PDFDocumentProxy,pages:number[],signal:AbortSignal,progress:(done:number)=>void,docTitle='Documento'):Promise<EpubExportSection[]>{
 if(!canConvert(await doc.getPermissions()))throw Error('PDF protegido: conversão indisponível.');
 const MAX_EPUB_TEXT=32*1024*1024;
 const extracted:ExtractedPdfPage[]=[];
 const imageBudget={count:0,bytes:0};
 const brokenFonts=new Set<string>();
 let textBytes=0,withContent=0;
 const enc=new TextEncoder();
 const outlineByPage=new Map<number,string>();
 try{
  const entries=await outline(doc);
  for(const e of entries){
   if(e.page>=1&&e.page<=doc.numPages&&!outlineByPage.has(e.page)&&e.title.trim())outlineByPage.set(e.page,e.title.trim());
  }
 }catch{}
 for(const n of pages){
  signal.throwIfAborted();
  const page=await doc.getPage(n);
  try{
   signal.throwIfAborted();
   let opList:{fnArray:number[];argsArray:unknown[]}|null=null;
   try{opList=await page.getOperatorList();}catch{opList=null;}
   signal.throwIfAborted();
   const content=await page.getTextContent();
   signal.throwIfAborted();
   const resolvedFonts:Record<string,string>={};
   for(const fn of Object.keys(content.styles??{})){
    try{
     const obj=page.commonObjs.has(fn)?(page.commonObjs.get(fn) as {name?:string;italic?:boolean;isItalic?:boolean;bold?:boolean;black?:boolean;flags?:number}|null):null;
     if(obj){
      const flags=typeof obj.flags==='number'?obj.flags:0;
      const tags:string[]=[];
      if(obj.name)tags.push(String(obj.name));
      if(obj.italic||obj.isItalic||(flags&64)||(flags&8))tags.push('Italic');
      if(obj.bold||obj.black||(flags&262144))tags.push('Bold');
      if(tags.length)resolvedFonts[fn]=tags.join('-');
     }
    }catch{}
   }
   let blocks=buildEpubBlocks(content.items,content.styles as Record<string,{fontFamily?:string}>,resolvedFonts);
   const pageFonts=new Set<string>();
   for(const raw of content.items){
    if(raw&&typeof raw==='object'&&'fontName' in raw&&typeof raw.fontName==='string')pageFonts.add(raw.fontName);
   }
   const brokenDetected=hasUnmappedGlyphs(content.items)||isCorruptedText(blocks);
   if(brokenDetected){
    // Remember any cursive/non-standard font on this page so other pages using the same broken CMap font also get OCR.
    for(const fn of pageFonts){
     const name=resolvedFonts[fn]||fn;
     if(/italic|oblique|cursiv|script|print|hand/i.test(name))brokenFonts.add(fn);
    }
   }
   const needsOcr=brokenDetected||[...pageFonts].some(fn=>brokenFonts.has(fn));
   if(needsOcr&&typeof window!=='undefined'&&typeof window.marcialReader?.ocrPage==='function'){
    try{
     const vp=page.getViewport({scale:250/72});
     const cw=Math.min(2800,Math.max(1,Math.ceil(vp.width))),ch=Math.min(3800,Math.max(1,Math.ceil(vp.height)));
     const scale=Math.min(cw/vp.width,ch/vp.height)*(250/72);
     const renderVp=page.getViewport({scale});
     const canvas=document.createElement('canvas');
     canvas.width=Math.max(1,Math.ceil(renderVp.width));canvas.height=Math.max(1,Math.ceil(renderVp.height));
     try{
      const task=page.render({canvas,viewport:renderVp,intent:'display',annotationMode:AnnotationMode.DISABLE,background:'#ffffff'});
      await task.promise;signal.throwIfAborted();
      const blob=await new Promise<Blob|null>(res=>canvas.toBlob(b=>res(b),'image/png'));
      if(blob&&blob.size<=8*1024*1024){
       const res=await window.marcialReader.ocrPage(new Uint8Array(await blob.arrayBuffer()));
       if(res.ok&&res.value.trim().length>10){
        const hasItalic=blocks.some(b=>b.runs.some(r=>r.italic));
        const recovered=blocksFromOcrText(res.value,hasItalic);
        if(recovered.length)blocks=recovered;
       }
      }
     }finally{canvas.width=0;canvas.height=0;}
    }catch{}
   }
   const images=opList?await extractPageImages(page,opList,n,imageBudget,signal):[];
   if(blocks.length||images.length)withContent++;
   const pageText=blocks.map(b=>b.runs.map(r=>r.text).join('')).join('\n');
   textBytes+=enc.encode(pageText).length;
   if(textBytes>MAX_EPUB_TEXT)throw Error('Conteúdo excede o limite de 32 MiB de texto para EPUB.');
   extracted.push({page:n,blocks,images});
   progress(extracted.length);
  }finally{
   try{page.cleanup();}catch{}
  }
 }
 signal.throwIfAborted();
 if(!withContent)throw Error('Nenhuma página contém texto ou imagem extraível. PDF digitalizado precisa de OCR.');
 return groupPagesIntoChapters(extracted,outlineByPage,docTitle);
}

export async function pdfToVirtualEpubBook(doc:PDFDocumentProxy,title:string,signal:AbortSignal,progress:(done:number,total:number)=>void):Promise<EpubBook>{
 const total=Math.min(doc.numPages,MAX_EPUB_PAGES);
 const pages=Array.from({length:total},(_,i)=>i+1);
 const sections=await prepareEpubSections(doc,pages,signal,done=>progress(done,total),title);
 const images=new Map<string,string>();
 const chapters:EpubChapter[]=[];
 const toc:EpubToc[]=[];
 type NodeItem=EpubChapter['nodes'][number];
 for(let i=0;i<sections.length;i++){
  const s=sections[i];
  const blocks=s.blocks??[];
  const firstHeading=blocks[0]&&(blocks[0].kind==='h1'||blocks[0].kind==='h2');
  const nodes:NodeItem[]=firstHeading?[]:[{tag:'h1',children:[s.title]}];
  let len=firstHeading?0:s.title.length;
  for(const b of blocks){
   const children:NodeItem[]=b.runs.map(r=>{
    len+=r.text.length;
    if(r.bold&&r.italic)return {tag:'strong',children:[{tag:'em',children:[r.text]}]};
    if(r.bold)return {tag:'strong',children:[r.text]};
    if(r.italic)return {tag:'em',children:[r.text]};
    return r.text;
   });
   nodes.push({tag:b.kind,children});
  }
  for(const img of s.images??[]){
   const bytes=new Uint8Array(img.bytes.byteLength);
   bytes.set(img.bytes);
   const url=URL.createObjectURL(new Blob([bytes],{type:img.mediaType}));
   images.set(img.id,url);
   nodes.push({tag:'figure',children:[{tag:'img',children:[],src:url,alt:img.alt}]});
  }
  chapters.push({path:'/pdf/chapter-'+(i+1)+'.xhtml',nodes,length:Math.max(len,1)});
  toc.push({label:s.title,chapter:i,depth:0});
 }
 let disposed=false;
 return {
  title,
  metadata:{title,author:'',publisher:'',date:'',language:'pt-BR',subject:'',cover:''},
  chapters,
  toc,
  images,
  dispose:()=>{if(disposed)return;disposed=true;for(const u of images.values())URL.revokeObjectURL(u);images.clear();chapters.length=0;toc.length=0;}
 };
}
