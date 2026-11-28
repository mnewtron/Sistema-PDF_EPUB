import {AnnotationMode,OPS,type PDFDocumentProxy} from 'pdfjs-dist';
import {loadPdf,disposePdf} from './pdf-engine';
import {checkOrganizable,organizePdf,pixels} from './pdf-organizer';
import {initialPlan} from './organizer-model';
import {parsePositions} from './advanced-organizer';
import {cropBox,makeScanPdf,scanDimensions,QUALITY,MAX_SCAN_PAGES,MAX_SCAN_BYTES,type Box,type Margins,type Quality,type ScanPage} from './processing-model';

export async function cropPdf(doc:PDFDocumentProxy,positions:string,margins:Margins,progress:(s:string)=>void){
 const plan=initialPlan(doc.numPages),selected=parsePositions(positions,plan.length),boxes:Array<Box|null>=plan.map(()=>null);
 if(!Object.values(margins).some(n=>n>0))throw Error('Informe pelo menos uma margem positiva.');
 for(const i of selected){const p=await doc.getPage(i+1);boxes[i]=cropBox(p.view,p.rotate,p.userUnit,margins);}
 return organizePdf(doc,plan,progress,[],boxes);
}
export async function optimizePdf(doc:PDFDocumentProxy,progress:(s:string)=>void){
 return organizePdf(doc,initialPlan(doc.numPages),progress);
}
const imageOps=new Set<number>([OPS.paintImageXObject,OPS.paintInlineImageXObject,OPS.paintImageXObjectRepeat,OPS.paintInlineImageXObjectGroup,OPS.paintImageMaskXObject,OPS.paintImageMaskXObjectGroup,OPS.paintImageMaskXObjectRepeat]);
export async function compactScan(doc:PDFDocumentProxy,quality:Quality,progress:(s:string)=>void){
 await checkOrganizable(doc);
 if(doc.numPages>MAX_SCAN_PAGES)throw Error('Compactação de digitalizações: até 200 páginas.');
 if(await doc.getOutline()||Object.keys(await doc.getDestinations()).length)throw Error('PDF com sumário ou destinos: use Otimizar estrutura.');
 const checkAbort=(signal:AbortSignal)=>{if(signal.aborted)throw Error('Tempo limite de compactação (180 segundos).');};
 const abort=new AbortController();let copy:PDFDocumentProxy|undefined,timer:ReturnType<typeof setTimeout>|undefined;
 const work=async()=>{
  const pages:ScanPage[]=[];let total=0;
  // All eligibility checks precede the lossy transformation.
  for(let i=1;i<=doc.numPages;i++){
   checkAbort(abort.signal);progress('Verificando elegibilidade: '+i+'/'+doc.numPages+'…');
   const p=await doc.getPage(i);
   if((await p.getTextContent()).items.some(x=>'str'in x&&x.str.length)|| (await p.getAnnotations()).length)
    throw Error('Página '+i+' contém texto selecionável ou anotação. Use Otimizar estrutura.');
   const ops=await p.getOperatorList({annotationMode:AnnotationMode.DISABLE});
   if(!ops.fnArray.some(op=>imageOps.has(op)))throw Error('Página '+i+' não é uma digitalização com imagem. Use Otimizar estrutura.');
   p.cleanup();
  }
  for(let i=1;i<=doc.numPages;i++){
   checkAbort(abort.signal);progress('Compactando página '+i+'/'+doc.numPages+'…');
   const p=await doc.getPage(i),base=p.getViewport({scale:1,rotation:0}),dim=scanDimensions(base.width,base.height,quality);
   const c=document.createElement('canvas');c.width=dim.width;c.height=dim.height;
   try{
    const task=p.render({canvas:c,viewport:p.getViewport({scale:dim.scale,rotation:0}),annotationMode:AnnotationMode.DISABLE,background:'#ffffff'});
    const stop=()=>task.cancel();abort.signal.addEventListener('abort',stop,{once:true});
    try{await task.promise;}finally{abort.signal.removeEventListener('abort',stop);}
    checkAbort(abort.signal);
    const blob=await new Promise<Blob>((resolve,reject)=>c.toBlob(b=>b&&b.type==='image/jpeg'?resolve(b):reject(Error('Não foi possível codificar JPEG.')),'image/jpeg',QUALITY[quality].jpeg));
    const jpeg=new Uint8Array(await blob.arrayBuffer());total+=jpeg.byteLength;
    if(total>MAX_SCAN_BYTES)throw Error('Compactação acima de 90 MiB de imagens.');
    pages.push({width:base.width,height:base.height,pixelsW:c.width,pixelsH:c.height,rotation:p.rotate,jpeg});
   }finally{c.width=c.height=0;p.cleanup();}
  }
  const bytes=makeScanPdf(pages);checkAbort(abort.signal);
  copy=await loadPdf(bytes.slice());if(abort.signal.aborted){disposePdf(copy);throw Error('Tempo limite de compactação.');}
  if(copy.numPages!==doc.numPages)throw Error('Quantidade de páginas divergente.');
  for(let i=1;i<=doc.numPages;i++){
   checkAbort(abort.signal);progress('Conferindo cópia: '+i+'/'+doc.numPages+'…');
   const a=await doc.getPage(i),b=await copy.getPage(i),v=a.getViewport({scale:1}),w=b.getViewport({scale:1});
   if(a.rotate!==b.rotate||Math.abs(v.width-w.width)>.02||Math.abs(v.height-w.height)>.02)throw Error('Geometria divergente.');
   const x=await pixels(a,a.rotate),y=await pixels(b,b.rotate);
   if(x.width!==y.width||x.height!==y.height)throw Error('Prévia divergente.');
   let sum=0;for(let j=0;j<x.data.length;j+=4)sum+=Math.max(Math.abs(x.data[j]-y.data[j]),Math.abs(x.data[j+1]-y.data[j+1]),Math.abs(x.data[j+2]-y.data[j+2]));
   if(sum/(x.data.length/4)>22)throw Error('Perda visual excessiva na página '+i+'. Escolha uma qualidade superior.');
  }
  return bytes;
 };
 try{return await Promise.race([work(),new Promise<never>((_,reject)=>{timer=setTimeout(()=>{abort.abort();reject(Error('Tempo limite de compactação (180 segundos).'));},180000);})]);}
 finally{clearTimeout(timer);if(copy)disposePdf(copy);}
}
