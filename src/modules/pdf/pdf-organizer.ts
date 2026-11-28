import type {PDFDocumentProxy,PDFPageProxy} from 'pdfjs-dist';
import {AnnotationMode} from 'pdfjs-dist';
import {loadPdf,disposePdf,outline} from './pdf-engine';
import {ORGANIZER_MAX_BYTES} from './organizer-model';
import {pageGroups,sourceOf,type AdvancedPage} from './advanced-organizer';
import type {Box} from './processing-model';
export async function checkOrganizable(doc:PDFDocumentProxy){
 const info=(await doc.getMetadata()).info as Record<string,unknown>;
 if((await doc.getPermissions())!==null||info.EncryptFilterName||info.IsAcroFormPresent||info.IsXFAPresent||info.IsSignaturesPresent||doc.isPureXfa||await doc.getFieldObjects())throw Error('PDF protegido, assinado ou com formulário: organização bloqueada nesta etapa.');
 if(await doc.hasJSActions()||await doc.getJSActions()||await doc.getAttachments())throw Error('PDF com scripts ou anexos: organização bloqueada nesta etapa.');
 if((await doc.getDownloadInfo()).length>ORGANIZER_MAX_BYTES)throw Error('PDF acima de 100 MiB.');
}
export function pixels(page:PDFPageProxy,rotation:number,crop?:Box|null){
 const base=page.getViewport({scale:1,rotation}),[a,b,c,d,e,f]=base.transform;
 const rect=crop?[a*crop[0]+c*crop[1]+e,b*crop[0]+d*crop[1]+f,a*crop[2]+c*crop[3]+e,b*crop[2]+d*crop[3]+f]:[0,0,base.width,base.height];
 const w=Math.abs(rect[2]-rect[0]),h=Math.abs(rect[3]-rect[1]),scale=Math.min(1,120/Math.max(w,h));
 const viewport=page.getViewport({scale,rotation,offsetX:-Math.min(rect[0],rect[2])*scale,offsetY:-Math.min(rect[1],rect[3])*scale}),canvas=document.createElement('canvas');
 canvas.width=Math.max(1,Math.ceil(w*scale-1e-8));canvas.height=Math.max(1,Math.ceil(h*scale-1e-8));
 return (async()=>{try{
  const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Canvas indisponível.');
  await page.render({canvas,viewport,annotationMode:AnnotationMode.ENABLE}).promise;
  return {width:canvas.width,height:canvas.height,data:ctx.getImageData(0,0,canvas.width,canvas.height).data};
 }finally{canvas.width=canvas.height=0;}})();
}
async function signature(page:PDFPageProxy){
 const text=(await page.getTextContent()).items.map(x=>'str'in x?x.str:'').join('');
 const ann=(await page.getAnnotations({intent:'display'})).map(a=>JSON.stringify([a.subtype,a.contentsObj?.str??'',a.titleObj?.str??'',a.rect])).sort();
 return {text,ann:JSON.stringify(ann),view:page.view,userUnit:page.userUnit};
}
export function similar(a:Uint8ClampedArray,b:Uint8ClampedArray){
 if(a.length!==b.length)return false;
 let sum=0,different=0;
 for(let i=0;i<a.length;i+=4){const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));sum+=d;if(d>24)different++;}
 return sum/(a.length/4)<=2&&different/(a.length/4)<=0.025;
}
export async function organizePdf(doc:PDFDocumentProxy,plan:AdvancedPage[],progress:(s:string)=>void,others:PDFDocumentProxy[]=[],crops?:Array<Box|null>){
 if(crops&&crops.length!==plan.length)throw Error('Recorte incompatível com plano.');
 const docs=[doc,...others],groups=pageGroups(plan,docs.map(d=>d.numPages));
 if(groups.length>20)throw Error('Limite de 20 grupos de cópias por operação.');let worker:PDFDocumentProxy|undefined,copy:PDFDocumentProxy|undefined;
 let timer:ReturnType<typeof setTimeout>|undefined;let expired=false;
 // Do not modify the open document or its annotationStorage. The specialized
 // worker sees an independent byte copy, while verification uses stock PDF.js.
 const work=async()=>{
  const used=new Set([0,...groups.map(g=>g.source)]),inputs=new Map<number,Uint8Array>();let size=0;
  for(const i of used){await checkOrganizable(docs[i]);const b=await docs[i].getData();size+=b.byteLength;if(size>ORGANIZER_MAX_BYTES)throw Error('Total de PDFs de origem acima de 100 MiB.');inputs.set(i,b);}
  const source=inputs.get(0)!;
  if(groups.reduce((sum,g)=>sum+(g.source===0?0:inputs.get(g.source)!.byteLength),0)>ORGANIZER_MAX_BYTES)throw Error('Limite de memória para cópias de outras origens.');
  const jobs=groups.map(g=>({document:g.source===0?null:inputs.get(g.source)!,includePages:g.includePages,pageIndices:g.pageIndices,mrRotationOffsets:plan.map(p=>p.rotation),...(crops?{mrCropBoxes:crops}:{})}));
  if(expired)throw Error('Tempo limite.');
  progress('Reorganizando a estrutura do PDF…');
  worker=await loadPdf(source.slice(),true);
  if(expired){disposePdf(worker);throw Error('Tempo limite.');}
  const bytes=await worker.extractPages(jobs);
  disposePdf(worker);worker=undefined;
  if(expired)throw Error('Tempo limite.');
  if(!(bytes instanceof Uint8Array)||bytes.length<16||bytes.length>ORGANIZER_MAX_BYTES)throw Error('Motor não produziu uma cópia válida de até 100 MiB.');
  copy=await loadPdf(bytes.slice());
  if(expired){disposePdf(copy);throw Error('Tempo limite.');}
  if(copy.numPages!==plan.length)throw Error('Quantidade de páginas divergente.');
  await checkOrganizable(copy);
  const expectedOutline=[];
  for(const g of groups){const map=new Map(g.includePages.map((n,i)=>[n+1,g.pageIndices[i]+1]));for(const o of await outline(docs[g.source]))if(map.has(o.page))expectedOutline.push({...o,page:map.get(o.page)!});}
  const afterOutline=await outline(copy);
  if(JSON.stringify(expectedOutline)!==JSON.stringify(afterOutline))throw Error('A cópia não preservou os destinos do sumário das páginas mantidas.');
  for(let i=0;i<plan.length;i++){
   if(expired)throw Error('Tempo limite.');
   progress('Verificando página '+(i+1)+' de '+plan.length+'…');
   const original=await docs[sourceOf(plan[i])].getPage(plan[i].page),out=await copy.getPage(i+1);
   const rotation=((original.rotate+plan[i].rotation)%360+360)%360;
   if(out.rotate!==rotation)throw Error('Rotação divergente na página '+(i+1)+'.');
   const a=await signature(original),b=await signature(out);
   const crop=crops?.[i],expectedView=crop??a.view;
   if((!crop&&a.text!==b.text)||a.ann!==b.ann||a.userUnit!==b.userUnit||expectedView.some((v,k)=>Math.abs(v-b.view[k])>0.01))throw Error('Conteúdo, anotações ou geometria divergente na página '+(i+1)+'.');
   const pa=await pixels(original,rotation,crop),pb=await pixels(out,rotation);
   if(pa.width!==pb.width||pa.height!==pb.height||!similar(pa.data,pb.data))throw Error('Conferência visual divergente na página '+(i+1)+'.');
  }
  return bytes;
 };
 try{return await Promise.race([work(),new Promise<never>((_,reject)=>{timer=setTimeout(()=>{expired=true;reject(Error('Tempo limite da organização (180 segundos). Nenhum arquivo salvo.'));},180000);})]);}
 finally{clearTimeout(timer);if(worker)disposePdf(worker);if(copy)disposePdf(copy);}
}
