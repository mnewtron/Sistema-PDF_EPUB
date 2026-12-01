/// <reference types="vite/client" />
import {getDocument,GlobalWorkerOptions,PDFWorker} from 'pdfjs-dist';
import type {PDFDocumentProxy} from 'pdfjs-dist';
import {releaseSearchCache} from './search-cache';
import {registerPdfAccess,passwordValid,MAX_PASSWORD_ATTEMPTS,type PasswordRequest} from './access-policy';
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
GlobalWorkerOptions.workerSrc=new URL(worker,location.href).href;
const assets=new URL('./pdf-assets/',location.href).href;
const disposers=new WeakMap<PDFDocumentProxy,()=>void>();
export function disposePdf(doc:PDFDocumentProxy){releaseSearchCache(doc);disposers.get(doc)?.();disposers.delete(doc);}
export async function loadPdf(bytes:Uint8Array,organizer=false,requestPassword?:PasswordRequest,signal?:AbortSignal):Promise<PDFDocumentProxy>{
 if(signal?.aborted)throw Error('Abertura do PDF cancelada.');
 const port=new Worker(organizer?new URL("./assets/mr-organizer.worker.mjs",location.href):GlobalWorkerOptions.workerSrc,{type:"module"});
 let bridge:PDFWorker;
 try{bridge=PDFWorker.create({port});}catch(e){port.terminate();throw e;}
 let task:ReturnType<typeof getDocument>;
 try{task=getDocument({worker:bridge,disableWorkerRendering:true,data:bytes,cMapUrl:assets+'cmaps/',cMapPacked:true,standardFontDataUrl:assets+'standard_fonts/',wasmUrl:assets+'wasm/',iccUrl:assets+'iccs/',enableXfa:false,useWorkerFetch:false,maxImageSize:32_000_000,canvasMaxAreaInBytes:32_000_000});}catch(e){bridge.destroy();port.terminate();throw e;}
 let timer:ReturnType<typeof setTimeout>|undefined;
 const prompts=new AbortController();let tries=0,asked=false;
 let rejectPrompt:(reason:Error)=>void=()=>{};
 let rejectTimeout:(reason:Error)=>void=()=>{};
 const deadline=new Promise<never>((_,reject)=>{rejectTimeout=reject;});
 const setDeadline=(ms:number)=>{clearTimeout(timer);timer=setTimeout(()=>rejectTimeout(Error('Tempo limite ao abrir PDF.')),ms);};
 setDeadline(20000);
 const passwordFailure=new Promise<never>((_,reject)=>{rejectPrompt=reject;});
 if(requestPassword&&!organizer)task.onPassword=(update:(password:string)=>void,reason:number)=>{
  if(!asked)setDeadline(120000);
  asked=true;
  if(tries>=MAX_PASSWORD_ATTEMPTS){rejectPrompt(Error('Limite de tentativas de senha atingido.'));return;}
  tries++;
  void requestPassword(reason===2,prompts.signal).then(value=>{
   if(prompts.signal.aborted)return;
   if(value===null){rejectPrompt(Error('Abertura do PDF cancelada.'));return;}
   if(!passwordValid(value)){rejectPrompt(Error('Senha inválida.'));return;}
   update(value);
  }).catch(()=>rejectPrompt(Error('Abertura do PDF cancelada.')));
 };
 let abortReject:(reason:Error)=>void=()=>{};
 const canceled=new Promise<never>((_,reject)=>{abortReject=reject;});
 const abort=()=>abortReject(Error('Abertura do PDF cancelada.'));
 signal?.addEventListener('abort',abort,{once:true});
 const failure=new Promise<never>((_,reject)=>port.addEventListener('error',()=>reject(Error('Falha ao iniciar motor PDF.')),{once:true}));
 try{const doc=await Promise.race([task.promise.then(async doc=>{await registerPdfAccess(doc,asked);return doc;}),failure,passwordFailure,deadline,canceled]); disposers.set(doc,()=>{let stopped=false;const shutdown=()=>{if(!stopped){stopped=true;try{bridge.destroy();}catch{}finally{port.terminate();}}};const stop=setTimeout(shutdown,2000);void Promise.resolve().then(()=>task.destroy()).catch(()=>{}).finally(()=>{clearTimeout(stop);shutdown();});});return doc;}
 catch(e){void Promise.resolve().then(()=>task.destroy()).catch(()=>{});try{bridge.destroy();}catch{}finally{port.terminate();}throw e;}
 finally{signal?.removeEventListener('abort',abort);prompts.abort();clearTimeout(timer);}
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
