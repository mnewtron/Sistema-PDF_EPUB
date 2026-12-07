import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {pdfAccess} from './access-policy';
import {TextLayer,AnnotationMode} from 'pdfjs-dist';
import type {PDFDocumentProxy,PDFPageProxy,RenderTask} from 'pdfjs-dist';
import type {PdfState} from '../../renderer/shell-model';
import {matches,pageIndex,type SearchHighlight} from './search-model';
import {useStudy,type SurfaceRegistry,type PageSurface} from './use-study';
import {StudyOverlay,useDrawing} from './StudyTools';
import type {Geometry} from './anchor-model';
import {pageRotation} from './rotation-model';
import {readingScale,boundedScale} from './view-model';
type Props={doc:PDFDocumentProxy;pdf:PdfState;page:number;width:number;height:number;query:SearchHighlight|null;surfaces:SurfaceRegistry;study:ReturnType<typeof useStudy>;drawing:ReturnType<typeof useDrawing>;onReady:(page:number,zoom:number,status:string,height:number)=>void;onActivate:(page:number)=>void};
export function PdfSurface({doc,pdf,page,width,height,query,surfaces,study,drawing,onReady,onActivate}:Props){
 const canvas=useRef<HTMLCanvasElement>(null),paper=useRef<HTMLDivElement>(null),layer=useRef<HTMLDivElement>(null),[g,setG]=useState<Geometry|null>(null);
 const index=useRef<ReturnType<typeof pageIndex>|null>(null),divs=useRef<HTMLElement[]>([]),visited=useRef<SearchHighlight|null>(null);
 const markers=useRef<HTMLDivElement>(null);
 const callbacks=useRef(onReady);callbacks.current=onReady;
 const active=page===pdf.page;
 useLayoutEffect(()=>{
  const p=paper.current!,l=layer.current!,entry:PageSurface={page,paper:p,layer:l,geometry:null};surfaces.current.set(page,entry);
  return()=>{if(surfaces.current.get(page)===entry)surfaces.current.delete(page);};
 },[page,surfaces]);
 useEffect(()=>{
  let live=true,render:RenderTask|undefined,text:TextLayer|undefined,source:PDFPageProxy|undefined;
  const clean=()=>{try{source?.cleanup();}catch{}};
  const c=canvas.current!,l=layer.current!,p=paper.current!,entry=surfaces.current.get(page)!;
  entry.geometry=null;p.dataset.ready='false';setG(null);index.current=null;divs.current=[];markers.current?.replaceChildren();l.replaceChildren();
  const selection=window.getSelection();if(selection?.anchorNode&&l.contains(selection.anchorNode))selection.removeAllRanges();
  (async()=>{
   source=await doc.getPage(page);if(!live){clean();return;}
   const rotation=pageRotation(source.rotate,pdf.rotation),base=source.getViewport({scale:1,rotation});
   let scale=boundedScale(readingScale(pdf.fit,pdf.zoom,base.width,base.height,width,height),base.width,base.height);
   // Preserve crispness up to 500% zoom while bounding total canvas memory.
   if(pdf.layout!=='single')scale=Math.min(scale,Math.sqrt((pdf.layout==='continuous'?12_000_000:12_000_000)/(base.width*base.height)));
   const viewport=source.getViewport({scale,rotation});
   const cssW=Math.max(1,Math.floor(viewport.width)),cssH=Math.max(1,Math.floor(viewport.height));
   const rawDpr=typeof window!=='undefined'&&Number.isFinite(window.devicePixelRatio)?Math.min(2,Math.max(1,window.devicePixelRatio)):1;
   const dpr=cssW*cssH*rawDpr*rawDpr<=20_000_000?rawDpr:1;
   c.width=Math.max(1,Math.floor(cssW*dpr));c.height=Math.max(1,Math.floor(cssH*dpr));
   c.style.width=cssW+'px';c.style.height=cssH+'px';
   p.style.width=cssW+'px';p.style.height=cssH+'px';
   l.style.setProperty('--total-scale-factor',String(viewport.scale*viewport.userUnit));l.style.setProperty('--scale-round-x','1px');l.style.setProperty('--scale-round-y','1px');
   render=source.render({canvas:c,viewport,transform:dpr!==1?[dpr,0,0,dpr,0,0]:undefined,annotationMode:AnnotationMode.ENABLE});await render.promise;if(!live)return;
   const allowed=pdfAccess(doc).copy;
   let hasText=false;
   if(allowed){
    const content=await source.getTextContent();if(!live)return;
    text=new TextLayer({textContentSource:content,container:l,viewport});await text.render();if(!live)return;
    index.current=pageIndex(content.items as {str?:string;hasEOL?:boolean}[]);divs.current=text.textDivs;
    hasText=content.items.some(i=>'str' in i&&i.str.trim());
   }
   const geometry={viewport,view:source.view};entry.geometry=geometry;setG(geometry);p.dataset.renderPage=String(page);p.dataset.rotation=String(rotation);p.dataset.viewRotation=String(pdf.rotation);p.dataset.fit=pdf.fit;p.dataset.ready='true';
   callbacks.current(page,Math.max(1,Math.round(scale*100)),!allowed?'PDF protegido · seleção e cópia bloqueadas nesta etapa.':hasText?'':'Sem texto extraível nesta página (OCR em etapa futura).',c.height);
  })().catch(()=>{if(live){p.dataset.ready='error';callbacks.current(page,pdf.zoom,'Não foi possível concluir a renderização desta página.',Math.max(c.height,160));}});
  return()=>{live=false;entry.geometry=null;render?.cancel();text?.cancel();if(render)void render.promise.catch(()=>{}).finally(clean);else clean();};
 },[doc,page,pdf.zoom,pdf.rotation,pdf.fit,pdf.layout,width,height,surfaces]);
 useEffect(()=>{const c=canvas.current!,l=layer.current!;return()=>{c.width=0;c.height=0;l.replaceChildren();};},[]);
 useEffect(()=>{
  const container=markers.current,p=paper.current,idx=index.current;
  if(!g||!container||!p||!idx||!query||!query.keys.includes(pdf.key))return;
  const found=matches(idx.text,query.query,1000,query.options),box=p.getBoundingClientRect();
  if(!box.width||!box.height)return;
  const target=query.target?.key===pdf.key&&query.target.page===page?query.target:null;
  const spans=new Set<HTMLElement>(),fragment=document.createDocumentFragment();
  let cursor=0,count=0,firstActive:HTMLElement|null=null;
  // Match ranges may overlap several PDF.js text runs; do not mutate or wrap the text.
  for(let n=0;n<found.length;n++){
   const range=found[n];
   while(cursor<idx.segments.length&&idx.segments[cursor].end<=range.start)cursor++;
   for(let j=cursor;j<idx.segments.length&&idx.segments[j].start<range.end;j++){
    const part=idx.segments[j],span=divs.current[part.index],node=span?.firstChild;
    if(!node||node.nodeType!==Node.TEXT_NODE)continue;
    const a=Math.max(0,range.start-part.start),b=Math.min(node.textContent?.length??0,range.end-part.start);
    if(b<=a)continue;
    // Give the selected occurrence priority if an unusually dense page hits the visual cap.
    if(count>=2000&&n!==target?.index)continue;
    const domRange=document.createRange();domRange.setStart(node,a);domRange.setEnd(node,b);
    for(const r of domRange.getClientRects()){
     if(!r.width||!r.height)continue;
     const el=document.createElement('span'),isActive=n===target?.index;
     el.className='pdf-search-marker'+(isActive?' active':'');el.dataset.occurrence=String(n);
     el.style.left=(r.left-box.left)/box.width*100+'%';el.style.top=(r.top-box.top)/box.height*100+'%';
     el.style.width=r.width/box.width*100+'%';el.style.height=r.height/box.height*100+'%';
     fragment.append(el);count++;if(isActive&&!firstActive)firstActive=el;
    }
    span.classList.add('search-mark');spans.add(span);
   }
  }
  container.replaceChildren(fragment);
  let frame=0;
  if(firstActive&&visited.current!==query){
   const marker=firstActive;frame=requestAnimationFrame(()=>{
    if(!marker.isConnected)return;
    const scroll=p.closest('.pdf-scroll');if(!scroll)return;
    const r=marker.getBoundingClientRect(),s=scroll.getBoundingClientRect();
    // Nearest edge, rather than centering a virtual page into its successor.
    if(r.top<s.top+8)scroll.scrollTop+=r.top-s.top-12;
    else if(r.bottom>s.bottom-8)scroll.scrollTop+=r.bottom-s.bottom+12;
    if(r.left<s.left+8)scroll.scrollLeft+=r.left-s.left-12;
    else if(r.right>s.right-8)scroll.scrollLeft+=r.right-s.right+12;
    visited.current=query;
   });
  }
  return()=>{cancelAnimationFrame(frame);container.replaceChildren();for(const span of spans)span.classList.remove('search-mark');};
 },[query,g,pdf.key,page]);
 return <div className="pdf-paper" data-testid={active?'pdf-paper':'pdf-paper-extra'} data-page={page} data-dark={pdf.dark} ref={paper} onPointerDown={e=>{if(pdf.layout==='spread')onActivate(page);if(drawing.selectedImage&&!(e.target instanceof HTMLElement&&e.target.closest('.study-image-item')))drawing.setSelectedImage(null);}} onPointerUp={drawing.textUp}>
  <canvas ref={canvas} aria-hidden="true"/><div ref={layer} className="textLayer" role="document" aria-label={"Texto extraível da página "+page} data-testid={active?'pdf-text':'pdf-text-extra'}/><div className="pdf-search-markers" ref={markers} aria-hidden="true"/><StudyOverlay study={study} drawing={drawing} g={g} page={page}/>
 </div>;
}
