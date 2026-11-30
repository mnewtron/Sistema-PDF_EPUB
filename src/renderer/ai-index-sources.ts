import type {PDFDocumentProxy} from 'pdfjs-dist';
import type {EpubBook,EpubChapter} from '../modules/epub/epub-engine';
import {pdfAccess} from '../modules/pdf/access-policy';
import {INDEX_LIMITS,type IndexSource} from './ai-index';
const allowedPdf=(doc:PDFDocumentProxy)=>{const a=pdfAccess(doc);return a.verified&&a.copy&&!a.protected&&!a.passwordRequired;};
function check(signal:AbortSignal){if(signal.aborted)throw Error('Indexação cancelada.');}
export function pdfIndexSource(id:string,title:string,doc:PDFDocumentProxy,live:()=>boolean):IndexSource{
 return {id,title,format:'pdf',sections:doc.numPages,eligible:allowedPdf(doc),live:()=>live()&&allowedPdf(doc),async read(n,signal){
  if(!live()||!allowedPdf(doc))throw Error('PDF protegido ou fechado.');
  check(signal);const page=await doc.getPage(n);check(signal);
  const reader=page.streamTextContent().getReader();let text='',truncated=false;
  const cancel=()=>{void reader.cancel().catch(()=>{});};signal.addEventListener('abort',cancel,{once:true});
  try{while(true){check(signal);const r=await reader.read();check(signal);if(r.done)break;for(const item of r.value.items){if('str' in item){const value=item.str+' ';const left=INDEX_LIMITS.sectionChars-text.length;text+=value.slice(0,left);if(value.length>left){truncated=true;break;}}}if(truncated){await reader.cancel();break;}}return {text,truncated};}
  finally{signal.removeEventListener('abort',cancel);reader.releaseLock();}
 }};
}
export function epubIndexSource(id:string,title:string,book:EpubBook,live:()=>boolean):IndexSource{
 return {id,title,format:'epub',sections:book.chapters.length,eligible:true,live,async read(n,signal){
  check(signal);if(!live()||!book.chapters[n-1])throw Error('EPUB fechado.');
  let text='',truncated=false;
  function walk(nodes:EpubChapter['nodes']){for(const node of nodes){check(signal);if(truncated)return;if(typeof node==='string'){const value=node+' ',left=INDEX_LIMITS.sectionChars-text.length;text+=value.slice(0,left);if(value.length>left)truncated=true;}else walk(node.children);}}
  walk(book.chapters[n-1].nodes);return {text,truncated};
 }};
}
