import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createWheelPager,createWheelFontSizer,stepFontSize,FONT_SIZES,FONTS,FONT_LABELS,FONT_MIN,FONT_MAX,normalizeFont,normalizeSize} from './reading-controls';
import {createPageKeys} from './page-keys';
import {pageCount,pageIndex,virtualPosition,type EpubReadingState} from './epub-model';
import {mountChapter,type EpubBook,type EpubToc} from './epub-engine';
const GAP=32;
export function EpubReader({book,state,update,panel,toolbar}:{book:EpubBook;state:EpubReadingState;update:(patch:Partial<EpubReadingState>)=>void;panel:boolean;toolbar:boolean}){
 const host=useRef<HTMLDivElement>(null),flow=useRef<HTMLDivElement>(null),[pages,setPages]=useState(1),[current,setCurrent]=useState(0);
 const latest=useRef({state,update,pages,current});latest.current={state,update,pages,current};
 const fragment=useRef<string|undefined>(undefined);
 const measuring=useRef(false);
 const chapter=book.chapters[state.chapter];
 const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 function measure(){
  const h=host.current,f=flow.current;if(!h||!f||h.clientWidth<5||h.clientHeight<5){measuring.current=false;return;}
  const width=h.clientWidth;
  f.style.columnWidth=width+'px';f.style.columnGap=GAP+'px';f.style.height=h.clientHeight+'px';
  const count=pageCount(Math.max(f.scrollWidth,h.scrollWidth),width,GAP);
  let index=pageIndex(latest.current.state.fraction,count);
  if(fragment.current){
   const target=Array.from(f.querySelectorAll<HTMLElement>('[data-epub-anchor]')).find(el=>el.dataset.epubAnchor===fragment.current);
   fragment.current=undefined;
   if(target){const offset=target.getBoundingClientRect().left-h.getBoundingClientRect().left+h.scrollLeft;index=Math.max(0,Math.min(count-1,Math.floor(offset/(width+GAP))));latest.current.update({fraction:count>1?index/(count-1):0});}
  }
  h.scrollLeft=index*(width+GAP);setPages(count);setCurrent(index);
  measuring.current=false;
 }
 function queueMeasure(){measuring.current=true;clearTimeout(timer.current);timer.current=setTimeout(measure,0);}
 useLayoutEffect(()=>{const f=flow.current;if(!f)return;mountChapter(f,chapter.nodes);if(host.current)host.current.scrollLeft=0;measure();return()=>{clearTimeout(timer.current);};},[book,state.chapter]);
 useLayoutEffect(()=>{measure();return()=>clearTimeout(timer.current);},[state.font,state.family,state.margin,state.line,state.fraction,panel,toolbar,state.toc]);
 useEffect(()=>{
  const h=host.current;if(!h)return;
  const ro=new ResizeObserver(queueMeasure);ro.observe(h);
  h.addEventListener('load',queueMeasure,true);
  return()=>{ro.disconnect();h.removeEventListener('load',queueMeasure,true);clearTimeout(timer.current);};
 },[]);
 function turn(direction:'next'|'prev'){
  if(measuring.current)return;
  const {state:s,pages:n,current:i,update:change}=latest.current;
  if(direction==='next'&&i+1<n)change({fraction:(i+1)/(n-1)});
  else if(direction==='prev'&&i>0)change({fraction:(i-1)/(n-1)});
  else if(direction==='next'&&s.chapter+1<book.chapters.length)change({chapter:s.chapter+1,fraction:0});
  else if(direction==='prev'&&s.chapter>0)change({chapter:s.chapter-1,fraction:1});
 }
 const turnRef=useRef(turn);turnRef.current=turn;
 useEffect(()=>{
  const h=host.current;if(!h)return;
  const pager=createWheelPager(dir=>turnRef.current(dir),()=>!measuring.current);
  const font=createWheelFontSizer(dir=>latest.current.update({font:stepFontSize(latest.current.state.font,dir)}),()=>!measuring.current);
  const keys=createPageKeys(dir=>turnRef.current(dir),()=>!document.querySelector("dialog[open]"),()=>measuring.current,h);
  pager.bind(h);font.bind(h);keys.bind(window);
  return()=>{pager.unbind(h);font.unbind(h);keys.unbind(window);};
 },[book]);
 function jump(t:EpubToc){fragment.current=t.fragment;update({chapter:t.chapter,fraction:0});if(t.chapter===state.chapter)queueMeasure();}
 const atEnd=state.chapter===book.chapters.length-1&&current===pages-1;
 const global=virtualPosition(book.chapters.map(c=>c.length),state.chapter,state.fraction,atEnd);
 const title=book.toc.find(t=>t.chapter===state.chapter)?.label??'Seção '+(state.chapter+1);
 return <section className="epub-reader" data-testid="epub-reader" aria-label="Leitor EPUB">
  {toolbar&&<div className="epub-tools" data-testid="epub-tools" data-focus-zone="configurações EPUB" role="group" aria-label="Configurações de leitura EPUB">
   <label>Fonte <button type="button" className="button" data-testid="epub-font-down" aria-label="Reduzir tamanho da fonte" disabled={state.font<=FONT_MIN} onClick={()=>update({font:stepFontSize(state.font,-1)})}>−</button><select data-testid="epub-font" aria-label="Tamanho da fonte" value={state.font} onChange={e=>update({font:normalizeSize(e.target.value)})}>{FONT_SIZES.map(n=><option value={n} key={n}>{n} pt</option>)}</select><button type="button" className="button" data-testid="epub-font-up" aria-label="Aumentar tamanho da fonte" disabled={state.font>=FONT_MAX} onClick={()=>update({font:stepFontSize(state.font,1)})}>+</button></label>
   <label>Família <select data-testid="epub-family" aria-label="Família tipográfica" value={state.family} onChange={e=>update({family:normalizeFont(e.target.value)})}>{Object.entries(FONT_LABELS).map(([key,label])=><option value={key} key={key}>{key==='original'?'Padrão do leitor':label}</option>)}</select></label>
   <label>Papel <select data-testid="epub-paper-select" value={state.paper} onChange={e=>update({paper:e.target.value as EpubReadingState['paper']})}><option value="light">Claro</option><option value="sepia">Sépia</option><option value="dark">Noturno</option></select></label>
   <label>Margens <select data-testid="epub-margin" value={state.margin} onChange={e=>update({margin:Number(e.target.value) as EpubReadingState['margin']})}><option value={8}>Estreitas</option><option value={24}>Normais</option><option value={64}>Largas</option></select></label>
   <label>Entrelinhas <select data-testid="epub-line" value={state.line} onChange={e=>update({line:Number(e.target.value) as EpubReadingState['line']})}><option value={1.2}>Compactas</option><option value={1.6}>Normais</option><option value={2}>Amplas</option></select></label>
  </div>}
  <div className="epub-body">
   {panel&&state.toc&&<aside className="epub-outline" data-testid="epub-toc" data-focus-zone="sumário EPUB" aria-label="Sumário do EPUB"><strong>Sumário</strong>{book.toc.length?book.toc.map((t,i)=><button key={i} data-testid={'epub-toc-'+i} aria-current={t.chapter===state.chapter?"location":undefined} className={t.chapter===state.chapter?'selected':''} style={{paddingLeft:8+Math.min(5,t.depth)*10}} onClick={()=>jump(t)}>{t.label}</button>):book.chapters.map((_,i)=><button key={i} onClick={()=>update({chapter:i,fraction:0})}>Seção {i+1}</button>)}</aside>}
   <div className="epub-paper" data-paper={state.paper} data-testid="epub-paper" style={{padding:'12px '+state.margin+'px'}}>
    <div className="epub-viewport" ref={host} data-testid="epub-viewport" tabIndex={0} data-focus-zone="leitura EPUB" role="region" aria-label={"Leitura EPUB, "+title+", página "+(current+1)+" de "+pages}>
     <div className="epub-flow" ref={flow} data-testid="epub-content" role="document" style={{fontSize:state.font+'pt',fontFamily:FONTS[state.family]||'Georgia, serif',lineHeight:state.line}}/>
    </div>
   </div>
  </div>
  <div className="epub-footer" data-focus-zone="navegação EPUB" role="group" aria-label="Navegação do EPUB">
   <button className="button" data-testid="epub-toc-toggle" aria-pressed={state.toc} onClick={()=>update({toc:!state.toc})}>Sumário</button>
   <button className="button" data-testid="epub-prev" disabled={state.chapter===0&&current===0} onClick={()=>turn('prev')}>‹ Anterior</button>
   <button className="button" data-testid="epub-next" disabled={atEnd} onClick={()=>turn('next')}>Próxima ›</button>
   <span className="epub-chapter-name" title={title}>{title}</span>
   <span data-testid="epub-section" role="status">Seção: {current+1}/{pages}</span>
   <strong data-testid="epub-global" title="Posição de referência aproximada, em blocos de 1024 caracteres; não é paginação impressa.">Livro: {global.page}/{global.total} (virtual)</strong>
  </div>
 </section>;
}
