/// <reference types="vite/client" />
import {getDocument,GlobalWorkerOptions,PDFWorker} from 'pdfjs-dist';
import type {PDFDocumentProxy} from 'pdfjs-dist';
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
GlobalWorkerOptions.workerSrc=new URL(worker,location.href).href;
const assets=new URL('./pdf-assets/',location.href).href;
const disposers=new WeakMap<PDFDocumentProxy,()=>void>();
export function disposePdf(doc:PDFDocumentProxy){disposers.get(doc)?.();disposers.delete(doc);}
export async function loadPdf(bytes:Uint8Array,organizer=false):Promise<PDFDocumentProxy>{
 const port=new Worker(organizer?new URL("./assets/mr-organizer.worker.mjs",location.href):GlobalWorkerOptions.workerSrc,{type:"module"});
 const bridge=PDFWorker.create({port});
 const task=getDocument({worker:bridge,disableWorkerRendering:true,data:bytes,cMapUrl:assets+'cmaps/',cMapPacked:true,standardFontDataUrl:assets+'standard_fonts/',wasmUrl:assets+'wasm/',iccUrl:assets+'iccs/',enableXfa:false,useWorkerFetch:false,maxImageSize:32_000_000,canvasMaxAreaInBytes:32_000_000});
 let timer:ReturnType<typeof setTimeout>|undefined;
 const failure=new Promise<never>((_,reject)=>port.addEventListener('error',()=>reject(Error('Falha ao iniciar motor PDF.')),{once:true}));
 try{const doc=await Promise.race([task.promise,failure,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error('Tempo limite ao abrir PDF.')),20000);})]); disposers.set(doc,()=>{const stop=setTimeout(()=>{bridge.destroy();port.terminate();},2000);void task.destroy().catch(()=>{}).finally(()=>{clearTimeout(stop);bridge.destroy();port.terminate();});});return doc;}
 catch(e){void task.destroy().catch(()=>{});bridge.destroy();port.terminate();throw e;}
 finally{clearTimeout(timer);}
}
export type OutlineEntry={title:string;page:number;depth:number};
export async function outline(doc:PDFDocumentProxy):Promise<OutlineEntry[]>{
 const result:OutlineEntry[]=[];const list=await doc.getOutline();if(!list)return result;
 let visited=0;
 async function walk(items:NonNullable<typeof list>,depth:number){
  if(depth>12)return;
  for(const item of items){if(++visited>300)return;
   try{
    const dest=typeof item.dest==='string'?await doc.getDestination(item.dest):item.dest;
    if(Array.isArray(dest)&&dest[0]!=null){const page=typeof dest[0]==='number'?dest[0]+1:await doc.getPageIndex(dest[0])+1;
     if(Number.isInteger(page)&&page>=1&&page<=doc.numPages)result.push({title:item.title.slice(0,300),page,depth});}
   }catch{}
   if(item.items?.length)await walk(item.items,depth+1);
  }
 }
 await walk(list,0);return result;
}
