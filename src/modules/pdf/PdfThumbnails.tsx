import React,{useEffect,useRef,useState} from 'react';
import type {PDFDocumentProxy,RenderTask} from 'pdfjs-dist';
import {AnnotationMode} from 'pdfjs-dist';
import {pageRotation,type Rotation} from './rotation-model';
import {batchPages,batchStart,THUMB_BATCH} from './view-model';

// Only one low-resolution render in flight, at most twenty canvases in the panel.
export function PdfThumbnails({doc,page,pages,rotation,dark,go,close}:{doc:PDFDocumentProxy;page:number;pages:number;rotation:Rotation;dark:boolean;go:(page:number)=>void;close:()=>void}){
 const [start,setStart]=useState(()=>batchStart(page,pages));
 const list=useRef<HTMLDivElement>(null);
 const numbers=batchPages(start,pages);
 useEffect(()=>{setStart(batchStart(page,pages));},[page,pages]);
 useEffect(()=>{
  const host=list.current;if(!host)return;
  let live=true,task:RenderTask|undefined;
  const canvases=Array.from(host.querySelectorAll<HTMLCanvasElement>('canvas[data-thumb]'));
  for(const c of canvases){c.dataset.ready='false';c.width=0;c.height=0;}
  (async()=>{
   // Render current-page preview first, then the rest of the small group.
   const ordered=[...canvases].sort((a,b)=>Math.abs(Number(a.dataset.thumb)-page)-Math.abs(Number(b.dataset.thumb)-page));
   for(const c of ordered){
    if(!live)return;
    try{
     const source=await doc.getPage(Number(c.dataset.thumb));if(!live)return;
     const base=source.getViewport({scale:1,rotation:pageRotation(source.rotate,rotation)});
     const scale=Math.min(110/base.width,144/base.height,1);
     const viewport=source.getViewport({scale,rotation:pageRotation(source.rotate,rotation)});
     c.width=Math.max(1,Math.floor(viewport.width));c.height=Math.max(1,Math.floor(viewport.height));
     task=source.render({canvas:c,viewport,annotationMode:AnnotationMode.ENABLE});await task.promise;task=undefined;
     if(!live)return;c.dataset.ready='true';
    }catch{if(!live)return;c.dataset.ready='error';}
   }
  })();
  return()=>{live=false;task?.cancel();for(const c of canvases){c.width=0;c.height=0;}};
 },[doc,start,rotation]); // Page changes inside a group do not restart thumbnail rendering.
 useEffect(()=>{const host=list.current,b=host?.querySelector<HTMLElement>('[aria-current=page]');if(host&&b){const r=b.getBoundingClientRect(),h=host.getBoundingClientRect();if(r.top<h.top)host.scrollBy(0,r.top-h.top);else if(r.bottom>h.bottom)host.scrollBy(0,r.bottom-h.bottom);}},[page,start]);
 return <aside className="pdf-thumbnails" data-testid="pdf-thumb-panel" data-focus-zone="miniaturas" aria-label="Miniaturas de páginas">
  <div className="pdf-thumb-head"><strong>Páginas</strong><button className="button" aria-label="Recolher miniaturas" data-testid="pdf-thumb-close" onClick={close}>×</button></div>
  <div className="pdf-thumb-nav"><button className="button" data-testid="pdf-thumb-prev" aria-label="Grupo anterior" disabled={start===1} onClick={()=>setStart(Math.max(1,start-THUMB_BATCH))}>‹</button><span data-testid="pdf-thumb-range">{start}–{Math.min(pages,start+THUMB_BATCH-1)} / {pages}</span><button className="button" data-testid="pdf-thumb-next" aria-label="Próximo grupo" disabled={start+THUMB_BATCH>pages} onClick={()=>setStart(start+THUMB_BATCH)}>›</button></div>
  <div className="pdf-thumb-list" ref={list} data-dark={dark} tabIndex={0} role="region" aria-label="Lista de miniaturas">
   {numbers.map(n=><button key={n} data-testid={'pdf-thumb-'+n} aria-label={'Ir à página '+n} data-focus-default={n===page?"true":undefined} aria-current={n===page?'page':undefined} onClick={()=>go(n)}><canvas data-thumb={n} data-ready="false" aria-hidden="true"/><small>Página {n}</small></button>)}
  </div>
 </aside>;
}
