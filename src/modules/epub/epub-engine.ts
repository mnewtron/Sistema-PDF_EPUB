import ePub from 'epubjs';
import type {Book,NavItem} from 'epubjs';
import type Section from 'epubjs/types/section';
import {archivePath,SAFE_TAGS,DROP_TAGS,imageType,readingSemantics,hasFixedLayout,type ReadingSemantics} from './epub-model';
import {localMetadata,epubCover} from '../../renderer/library-metadata';
import type {LibraryMetadata} from '../../shared/contracts';
type SafeNode=string|{tag:string;children:SafeNode[];anchor?:string;src?:string;alt?:string;semantics?:ReadingSemantics};
export type EpubChapter={path:string;nodes:SafeNode[];length:number};
export type EpubToc={label:string;chapter:number;fragment?:string;depth:number};
export type EpubBook={title:string;metadata:LibraryMetadata;chapters:EpubChapter[];toc:EpubToc[];images:Map<string,string>;dispose:()=>void};
function createBookDisposer(images:Map<string,string>,chapters:EpubChapter[],toc:EpubToc[]){
 let disposed=false;
 return ()=>{if(disposed)return;disposed=true;for(const u of images.values())URL.revokeObjectURL(u);images.clear();chapters.length=0;toc.length=0;};
}
export async function loadEpub(bytes:Uint8Array,name:string,signal?:AbortSignal):Promise<EpubBook>{
 if(signal?.aborted)throw Error('Abertura do EPUB cancelada.');
 const array=bytes.buffer instanceof ArrayBuffer&&bytes.byteOffset===0&&bytes.byteLength===bytes.buffer.byteLength?bytes.buffer:new Uint8Array(bytes).buffer;
 const book=ePub({replacements:'none',requestMethod:async()=>{throw Error('Rede não permitida.');}}) as Book;
 const images=new Map<string,string>();let nodeBudget=300000,charBudget=12_000_000,imgBudget=40*1024*1024,closed=false,parserAlive=true;
 const deadline=performance.now()+30000;
 const check=()=>{if(signal?.aborted)throw Error('Abertura do EPUB cancelada.');if(performance.now()>deadline)throw Error('Tempo de leitura do EPUB excedido.');};
 // Use a true task boundary so the cancel button can run during large XHTML traversal.
 const yieldTask=()=>new Promise<void>(resolve=>setTimeout(resolve,0));
 async function bounded<T>(promise:Promise<T>,ms=20000):Promise<T>{
  check();let abort:()=>void=()=>{},timer:ReturnType<typeof setTimeout>|undefined;
  const canceled=new Promise<never>((_,reject)=>{abort=()=>reject(Error('Abertura do EPUB cancelada.'));signal?.addEventListener('abort',abort,{once:true});timer=setTimeout(()=>reject(Error('Tempo limite do EPUB.')),Math.max(1,Math.min(ms,deadline-performance.now())));});
  try{return await Promise.race([promise,canceled]);}
  finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
 }
 const destroyParser=()=>{if(parserAlive){parserAlive=false;try{book.destroy();}catch{}}};
 const cleanup=()=>{if(closed)return;closed=true;for(const u of images.values())URL.revokeObjectURL(u);images.clear();destroyParser();};
 try{
  // Parse EPUB 2/3 package and navigation with the same pinned engine used by the PoC.
  await bounded(Promise.all([book.open(array,'binary'),book.opened,book.ready]));
  const sections:Section[]=[];book.spine.each((s:Section)=>{if(s.linear!==false)sections.push(s);});
  if(hasFixedLayout(book.packaging.metadata.layout,sections.map(s=>s.properties??[])))throw Error('EPUB de layout fixo não suportado nesta etapa.');
  if(!sections.length||sections.length>1000)throw Error('Sumário ou seções do EPUB inválidos.');
  const chapters:EpubChapter[]=[];
  for(const section of sections){
   check();await yieldTask();check();
   const found=archivePath('/',section.url);if(!found)throw Error('Seção externa não permitida.');const path:string=found;
   const source=await bounded(book.archive.getText(path));if(typeof source!=='string')throw Error('Seção ausente.');
   const doc=new DOMParser().parseFromString(source,'application/xhtml+xml');
   if(doc.querySelector('parsererror'))throw Error('XHTML inválido.');
   const body=doc.getElementsByTagNameNS('*','body')[0];if(!body)throw Error('Seção sem conteúdo.');
   let length=0;
   async function convert(node:Node,depth:number):Promise<SafeNode[]>{
    if(--nodeBudget<0||depth>80)throw Error('EPUB excede o limite de complexidade.');
    if(nodeBudget%1024===0){check();await yieldTask();check();}
    if(node.nodeType===3||node.nodeType===4){const txt=node.nodeValue??'';length+=txt.length;charBudget-=txt.length;if(charBudget<0)throw Error('EPUB excede o limite de texto.');return [txt];}
    if(node.nodeType!==1)return [];
    const el=node as Element,tag=el.localName.toLowerCase();if(DROP_TAGS.has(tag)||el.namespaceURI!=='http://www.w3.org/1999/xhtml')return [];
    const anchor=(el.getAttribute('id')??'').slice(0,300)||undefined;
    const semantics=readingSemantics(tag,name=>el.getAttribute(name));
    if(tag==='img'){
     const src=archivePath(path,el.getAttribute('src')??'');const alt=(el.getAttribute('alt')??'Imagem').slice(0,500);
     if(!src)return [alt];
     if(!images.has(src)){
      try{const blob=await bounded(book.archive.getBlob(src));if(blob&&blob.size<=20*1024*1024&&blob.size<=imgBudget){
       const kind=imageType(new Uint8Array(await blob.slice(0,16).arrayBuffer()));if(kind){const raster=new Blob([blob],{type:kind});imgBudget-=blob.size;images.set(src,URL.createObjectURL(raster));}}}catch{check();}
     }
     const url=images.get(src);return url?[{tag:'img',children:[],src:url,alt,anchor,semantics}]:[alt];
    }
    const children:SafeNode[]=[];for(const child of Array.from(el.childNodes))children.push(...await convert(child,depth+1));
    return SAFE_TAGS.has(tag)?[{tag:tag==='a'?'span':tag,children,anchor,semantics}]:children;
   }
   const nodes:SafeNode[]=[];for(const n of Array.from(body.childNodes))nodes.push(...await convert(n,0));
   // Preserve inherited body/root language and direction in an inner wrapper.
   // The reader's outer column flow remains LTR for existing page navigation.
   const inherited=readingSemantics('div',n=>body.getAttribute(n)??doc.documentElement.getAttribute(n));
   chapters.push({path,nodes:Object.keys(inherited).length?[{tag:'div',children:nodes,semantics:inherited}]:nodes,length:Math.max(length,1)});
  }
  const toc:EpubToc[]=[];let visited=0;
  const navigation=await bounded(book.loaded.navigation);
  // Navigation href can be relative to the package or nav document (EPUB 2/3).
  const pack=book as unknown as {packaging:{navPath?:string;ncxPath?:string};resolve:(p:string)=>string};
  const nav=pack.packaging.navPath||pack.packaging.ncxPath;
  const navBase=nav?archivePath('/',pack.resolve(nav))??'/':'/';
  function walk(entries:NavItem[],depth:number){if(depth>12)return;
   for(const row of entries){if(++visited>1000)return;const href=String(row.href??'');const fragment=href.includes('#')?href.split('#').slice(1).join('#'):undefined;
    let dest=archivePath(navBase,href);let chapter=chapters.findIndex(s=>s.path===dest);
    if(chapter<0){dest=archivePath('/',pack.resolve(href));chapter=chapters.findIndex(s=>s.path===dest);}
    if(chapter>=0){let decoded:string|undefined;try{decoded=fragment?decodeURIComponent(fragment).slice(0,300):undefined;}catch{}toc.push({label:String(row.label||'Seção').trim().slice(0,300),chapter,fragment:decoded,depth});}
    if(row.subitems?.length)walk(row.subitems,depth+1);
   }
  }
  walk(navigation?.toc??[],0);
  const title=String(book.packaging.metadata.title||name).slice(0,300);
  const info=book.packaging.metadata;
  const metadata=localMetadata({title:info.title,author:info.creator,publisher:info.publisher,date:info.pubdate,language:info.language});
  try{
    const declared=book.packaging.coverPath;
    const cover=declared?archivePath('/',pack.resolve(declared)):null;
    if(cover&&!/^[a-z]+:/i.test(declared)&&!declared.startsWith('//')){
      const blob=await bounded(book.archive.getBlob(cover),3000);
      if(blob)metadata.cover=await epubCover(blob);
    }
  }catch{check();}
  check();
  // No active EPUB DOM, styles, scripts or iframe remain. Keep only reconstructed nodes and raster assets.
  destroyParser();
  return {title,metadata,chapters,toc,images,dispose:createBookDisposer(images,chapters,toc)};
 }catch(e){cleanup();throw e;}
}
export function mountChapter(host:HTMLElement,nodes:SafeNode[]){
 function node(n:SafeNode):Node{
  if(typeof n==='string')return document.createTextNode(n);
  const el=document.createElement(n.tag);
  if(n.anchor)el.dataset.epubAnchor=n.anchor;
  const a=n.semantics;
  if(a?.dir)el.setAttribute('dir',a.dir);
  if(a?.lang)el.setAttribute('lang',a.lang);
  if(a?.colSpan)el.setAttribute('colspan',String(a.colSpan));
  if(a?.rowSpan)el.setAttribute('rowspan',String(a.rowSpan));
  if(a?.scope)el.setAttribute('scope',a.scope);
  if(n.tag==='img'&&n.src){const img=el as HTMLImageElement;img.src=n.src;img.alt=n.alt??'';img.draggable=false;}
  else for(const child of n.children)el.appendChild(node(child));
  return el;
 }
 const fragment=document.createDocumentFragment();for(const n of nodes)fragment.appendChild(node(n));host.replaceChildren(fragment);
}
