import {AnnotationMode} from 'pdfjs-dist';
import type {PDFDocumentProxy} from 'pdfjs-dist';
import {canConvert,imageDimensions,textFromItems,MAX_IMAGE_BYTES,MAX_TEXT_BYTES,MAX_TOTAL_PIXELS,type ConvertFormat} from './conversion-model';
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
