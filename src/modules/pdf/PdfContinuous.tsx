import React,{useLayoutEffect,useMemo,useRef,useState,useEffect} from 'react';
import {rowOffsets,pageAt,visiblePages} from './view-model';
const GAP=24;
type Props={page:number;pages:number;estimate:number;scroll:React.RefObject<HTMLDivElement|null>;onPage:(p:number)=>void;render:(page:number,onHeight:(h:number)=>void)=>React.ReactNode};
export function PdfContinuous({page,pages,estimate,scroll,onPage,render}:Props){
 const [measured,setMeasured]=useState(new Map<number,number>()),[view,setView]=useState({top:0,height:600});
 const offsets=useMemo(()=>rowOffsets(pages,estimate+GAP,measured),[pages,estimate,measured]);
 const prev=useRef<number[]|null>(null),lastPage=useRef<number|null>(null),derived=useRef<number|null>(null),current=useRef(page);current.current=page;
 const onPageRef=useRef(onPage);onPageRef.current=onPage;
 const ignoredTop=useRef<number|null>(null);
 // Preserve the visible page and within-page offset when real page sizes replace estimates.
 useLayoutEffect(()=>{
  function sync(){const el=scroll.current;if(!el)return;
  let top=el.scrollTop;
  if(!prev.current||lastPage.current!==page&&derived.current!==page){top=offsets[page-1];}
  else if(prev.current!==offsets){const anchor=pageAt(prev.current,top);top=offsets[anchor-1]+Math.min(Math.max(0,top-prev.current[anchor-1]),offsets[anchor]-offsets[anchor-1]-1);}
  if(Math.abs(el.scrollTop-top)>.5){el.scrollTop=top;ignoredTop.current=el.scrollTop;}
  prev.current=offsets;lastPage.current=page;derived.current=null;
  const next={top:el.scrollTop,height:el.clientHeight};setView(v=>v.top===next.top&&v.height===next.height?v:next);}
  if(scroll.current)sync();else{const frame=requestAnimationFrame(sync);return()=>cancelAnimationFrame(frame);}
 },[offsets,page,scroll]);
 useEffect(()=>{
  const el=scroll.current;if(!el)return;
  let frame=0;
  const refresh=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{
   const top=el.scrollTop,height=el.clientHeight;setView(v=>v.top===top&&v.height===height?v:{top,height});
   if(ignoredTop.current!==null){const same=Math.abs(top-ignoredTop.current)<1;ignoredTop.current=null;if(same)return;}
   const n=top>0&&top+height>=el.scrollHeight-2?pages:pageAt(offsets,top+Math.min(height*.32,120));
   if(n!==current.current){derived.current=n;onPageRef.current(n);}
  });};
  el.addEventListener('scroll',refresh,{passive:true});const ro=new ResizeObserver(refresh);ro.observe(el);
  return()=>{el.removeEventListener('scroll',refresh);ro.disconnect();cancelAnimationFrame(frame);};
 },[offsets,pages,scroll]);
 const numbers=visiblePages(offsets,view.top,view.height);
 // Include the navigation target during the initial render, without keeping distant canvases.
 const shown=!prev.current||lastPage.current!==page&&derived.current!==page?visiblePages(offsets,offsets[page-1],view.height):numbers;
 const heightOf=(n:number,h:number)=>setMeasured(old=>{const size=Math.max(40,Math.ceil(h)+GAP);if(old.get(n)===size)return old;const next=new Map(old);next.set(n,size);return next;});
 return <div className="pdf-continuous" data-testid="pdf-continuous" style={{height:offsets[pages]}}>
  {shown.map(n=><div key={n} className="pdf-virtual-row" data-virtual-page={n} style={{top:offsets[n-1],minHeight:offsets[n]-offsets[n-1]}}>{render(n,h=>heightOf(n,h))}<div className="pdf-page-label">Página {n} de {pages}</div></div>)}
 </div>;
}
