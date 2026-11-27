import React,{useEffect,useRef,useState} from 'react';
import {TextLayer,AnnotationMode} from 'pdfjs-dist';
import type {PDFDocumentProxy,PDFPageProxy,RenderTask} from 'pdfjs-dist';
import type {PdfState} from '../../renderer/shell-model';
import {outline,type OutlineEntry} from './pdf-engine';
import {matches} from './search-model';
type Patch=Partial<Pick<PdfState,'page'|'zoom'|'dark'>>;
export function PdfReader({doc,pdf,update,query}:{doc:PDFDocumentProxy,pdf:PdfState,update:(p:Patch)=>void,query:string}){
 const canvas=useRef<HTMLCanvasElement>(null),layer=useRef<HTMLDivElement>(null),paper=useRef<HTMLDivElement>(null),scroll=useRef<HTMLDivElement>(null);
 const [status,setStatus]=useState('Carregando página…'),[toc,setToc]=useState<OutlineEntry[]>([]),[tocOpen,setTocOpen]=useState(false),[input,setInput]=useState(String(pdf.page));
 const [rendered,setRendered]=useState(0);
 useEffect(()=>{let live=true;setToc([]);outline(doc).then(t=>{if(live)setToc(t);}).catch(()=>{});return()=>{live=false;};},[doc]);
 useEffect(()=>{setInput(String(pdf.page));},[pdf.page]);
 useEffect(()=>{
  let live=true,render:RenderTask|undefined,text:TextLayer|undefined,page:PDFPageProxy|undefined;const c=canvas.current!,l=layer.current!,p=paper.current!;
  l.replaceChildren();setStatus('Carregando página…');p.dataset.ready='false';
  (async()=>{
   page=await doc.getPage(pdf.page);if(!live){page.cleanup();return;}
   const base=page.getViewport({scale:pdf.zoom/100});
   const scale=Math.min(1,8192/Math.max(base.width,base.height),Math.sqrt(8_000_000/(base.width*base.height)));
   const viewport=page.getViewport({scale:pdf.zoom/100*scale});
   c.width=Math.max(1,Math.floor(viewport.width));c.height=Math.max(1,Math.floor(viewport.height));
   p.style.width=c.width+'px';p.style.height=c.height+'px';
   l.style.setProperty('--total-scale-factor',String(viewport.scale*viewport.userUnit));l.style.setProperty('--scale-round-x','1px');l.style.setProperty('--scale-round-y','1px');
   render=page.render({canvas:c,viewport,annotationMode:AnnotationMode.DISABLE});
   await render.promise;if(!live)return;
   p.dataset.ready='true';
   const content=await page.getTextContent();if(!live)return;
   text=new TextLayer({textContentSource:content,container:l,viewport});await text.render();if(!live)return;
   setStatus(content.items.some(i=>'str' in i&&i.str.trim())?'':'Sem texto extraível nesta página (OCR em etapa futura).');setRendered(r=>r+1);
  })().catch(()=>{if(live)setStatus('Não foi possível concluir a renderização desta página.');});
  return()=>{live=false;render?.cancel();text?.cancel();};
 },[doc,pdf.page,pdf.zoom]);
 useEffect(()=>{const c=canvas.current,l=layer.current;return()=>{if(c){c.width=0;c.height=0;}l?.replaceChildren();};},[]);
 useEffect(()=>{
  const l=layer.current;if(!l)return;
  const spans=[...l.querySelectorAll('span:not(.markedContent)')];
  const selected=spans.filter(s=>matches(s.textContent??'',query,1).length>0);
  for(const s of selected)s.classList.add('search-mark');
  return()=>{for(const s of selected)s.classList.remove('search-mark');};
 },[query,rendered,pdf.page,pdf.zoom]);
 useEffect(()=>{scroll.current?.scrollTo(0,0);},[pdf.page,doc]);
 useEffect(()=>{
  const e=scroll.current;if(!e)return;
  const wheel=(ev:WheelEvent)=>{if(ev.ctrlKey){ev.preventDefault();if(ev.deltaY)update({zoom:pdf.zoom+(ev.deltaY<0?10:-10)});}};
  e.addEventListener('wheel',wheel,{passive:false});return()=>e.removeEventListener('wheel',wheel);
 },[pdf.zoom,update]);
 const go=()=>{update({page:Number(input)});setInput(String(Math.max(1,Math.min(pdf.pages,Number(input)||pdf.page))));};
 return <section className="pdf-reader">
  <div className="pdf-controls">
   <button className="button" data-testid="pdf-toc" aria-expanded={tocOpen} onClick={()=>setTocOpen(v=>!v)}>Sumário</button>
   <button className="button" data-testid="pdf-prev" disabled={pdf.page===1} onClick={()=>update({page:pdf.page-1})}>‹</button>
   <form onSubmit={e=>{e.preventDefault();go();}}><input aria-label="Página atual" data-testid="pdf-page" type="number" min={1} max={pdf.pages} value={input} onChange={e=>setInput(e.target.value)}/><span data-testid="pdf-pagination"> / {pdf.pages}</span></form>
   <button className="button" data-testid="pdf-next" disabled={pdf.page===pdf.pages} onClick={()=>update({page:pdf.page+1})}>›</button>
   <button className="button" data-testid="pdf-zoom-out" disabled={pdf.zoom===50} onClick={()=>update({zoom:pdf.zoom-10})}>−</button><span data-testid="pdf-zoom">{pdf.zoom}%</span><button className="button" data-testid="pdf-zoom-in" disabled={pdf.zoom===200} onClick={()=>update({zoom:pdf.zoom+10})}>+</button>
   <button className="button" data-testid="pdf-dark" aria-pressed={pdf.dark} onClick={()=>update({dark:!pdf.dark})} title="Inverte visualmente a página, inclusive imagens; não altera o PDF">Papel {pdf.dark?'claro':'escuro'}</button>
  </div>
  <div className="pdf-body">{tocOpen&&<aside className="pdf-outline" data-testid="pdf-outline"><strong>Sumário do PDF</strong>{toc.length?toc.map((e,i)=><button key={i} data-testid={'outline-'+i} style={{paddingLeft:8+Math.min(5,e.depth)*12}} onClick={()=>update({page:e.page})}>{e.title} <small>p. {e.page}</small></button>):<p>Sem sumário interno disponível.</p>}</aside>}
  <div className="pdf-scroll" ref={scroll} tabIndex={0} onKeyDown={e=>{if(e.ctrlKey||e.altKey||e.metaKey)return;if(e.key==='PageDown'||e.key==='PageUp'){e.preventDefault();update({page:pdf.page+(e.key==='PageDown'?1:-1)});}}}>
   <div className="pdf-paper" data-testid="pdf-paper" ref={paper} data-dark={pdf.dark}><canvas ref={canvas}/><div ref={layer} className="textLayer" data-testid="pdf-text"/></div>
  </div></div>
  <div className="pdf-message" role="status" data-testid="pdf-status">{status||'PDF somente leitura · texto selecionável · Ctrl + rolagem: zoom'}</div>
 </section>;
}
