import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createWheelPager,createWheelFontSizer,stepFontSize,FONT_SIZES,FONTS,FONT_LABELS,FONT_MIN,FONT_MAX,normalizeFont,normalizeSize} from './reading-controls';
import {createPageKeys} from './page-keys';
import {buildTocTree,pageCount,pageIndex,virtualPosition,type EpubReadingState,type TocTreeNode} from './epub-model';
import {mountChapter,type EpubBook,type EpubToc} from './epub-engine';
import type {EpubMark,EpubMarkChange,EpubMarkColor,EpubMarkType} from '../../shared/contracts';
import {clearEpubHighlights,renderEpubHighlights,selectionAnchor,textIndex} from './epub-marks';
import {EpubMarkTools,EpubMarkList} from './EpubMarks';
const GAP=32;
export function EpubReader({documentKey,book,state,update,panel,toolbar,fullscreen=false,showPanel,notebookTarget}:{documentKey:string;book:EpubBook;state:EpubReadingState;update:(patch:Partial<EpubReadingState>)=>void;panel:boolean;toolbar:boolean;fullscreen?:boolean;showPanel:()=>void;notebookTarget?:{mark:string;seq:number}}){
 const host=useRef<HTMLDivElement>(null),flow=useRef<HTMLDivElement>(null),[pages,setPages]=useState(1),[current,setCurrent]=useState(0);
 const latest=useRef({state,update,pages,current});latest.current={state,update,pages,current};
 const fragment=useRef<string|undefined>(undefined);
 const measuring=useRef(false);
 const chapter=book.chapters[state.chapter];
 const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const [marks,setMarks]=useState<EpubMark[]>([]),[marksOpen,setMarksOpen]=useState(false),[color,setColor]=useState<EpubMarkColor>('yellow');
 const [tocOverride,setTocOverride]=useState(false);
 const [collapsedToc,setCollapsedToc]=useState<Record<number,boolean>>({});
 useEffect(()=>setTocOverride(false),[panel]);
 useEffect(()=>setCollapsedToc({}),[book]);
 const [busy,setBusy]=useState(true),[loaded,setLoaded]=useState(false),[message,setMessage]=useState('Selecione um trecho e clique na ferramenta.');
 const pendingMark=useRef<EpubMark|null>(null),working=useRef(false),alive=useRef(false);
 const selected=useRef<ReturnType<typeof selectionAnchor>>(null);
 useEffect(()=>{
  alive.current=true;let active=true;
  window.marcialReader.listEpubMarks(documentKey).then(r=>{if(!active)return;if(r.ok){setMarks(r.value);setLoaded(true);}else setMessage(r.error);}).catch(()=>{if(active)setMessage('Falha ao carregar marcações. Reabra o livro.');}).finally(()=>{if(active)setBusy(false);});
  return()=>{active=false;alive.current=false;};
 },[documentKey]);
 useEffect(()=>{
  const host=flow.current;if(!host)return;
  const capture=()=>{const selection=window.getSelection();const match=selectionAnchor(host,latest.current.state.chapter,selection);if(match)selected.current=match;else if(selection&&(!selection.isCollapsed||(selection.anchorNode&&host.contains(selection.anchorNode))))selected.current=null;};
  const reset=()=>{selected.current=null;};
  document.addEventListener('selectionchange',capture);host.addEventListener('pointerdown',reset);
  return()=>{document.removeEventListener('selectionchange',capture);host.removeEventListener('pointerdown',reset);};
 },[book]);
 useLayoutEffect(()=>{selected.current=null;},[state.chapter,state.fraction]);
 async function changeMark(change:EpubMarkChange){
  if(working.current||!loaded)return false;
  working.current=true;setBusy(true);
  try{const r=await window.marcialReader.changeEpubMarks(documentKey,change);if(!alive.current)return false;
   if(!r.ok){setMessage(r.error);return false;}
   setMarks(r.value);setMessage(change.type==='remove'?'Marcação removida.':'Marcação salva localmente. EPUB original preservado.');return true;
  }catch{if(alive.current)setMessage('Falha ao salvar marcação EPUB.');return false;}
  finally{working.current=false;if(alive.current)setBusy(false);}
 }
 async function addMark(type:EpubMarkType){
  const f=flow.current;if(!f)return;
  const picked=selectionAnchor(f,state.chapter,window.getSelection())??selected.current;
  if(!picked||picked.anchor.chapter!==state.chapter||!textIndex(f).resolve(picked.anchor,picked.quote)){setMessage('Selecione um trecho de texto no capítulo (até 8.000 caracteres).');return;}
  if(await changeMark({type:'add',mark:{...picked,type,color,note:'',tag:''}})){selected.current=null;window.getSelection()?.removeAllRanges();}
 }
 function goMark(mark:EpubMark){
  if(mark.anchor.chapter>=book.chapters.length){setMessage('Capítulo da marcação indisponível.');return;}
  pendingMark.current=mark;fragment.current=undefined;selected.current=null;
  if(mark.anchor.chapter!==state.chapter)update({chapter:mark.anchor.chapter,fraction:0});else queueMeasure();
 }
 const lastTarget=useRef<number|null>(null);
 useEffect(()=>{if(!loaded||!notebookTarget||lastTarget.current===notebookTarget.seq)return;lastTarget.current=notebookTarget.seq;const mark=marks.find(m=>m.id===notebookTarget.mark);if(mark)goMark(mark);else setMessage('Marcação não localizada.');},[loaded,marks,notebookTarget]);
 function toggleMarks(){if(marksOpen&&panel){setMarksOpen(false);return;}setMarksOpen(true);if(!panel)showPanel();}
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
  if(pendingMark.current?.anchor.chapter===latest.current.state.chapter){
   const mark=pendingMark.current;pendingMark.current=null;
   const range=textIndex(f).resolve(mark.anchor,mark.quote);
   const rect=range&&Array.from(range.getClientRects()).find(r=>r.width>0&&r.height>0);
   if(rect){const offset=rect.left-h.getBoundingClientRect().left+h.scrollLeft;index=Math.max(0,Math.min(count-1,Math.floor((offset+0.01)/(width+GAP))));latest.current.update({fraction:count>1?index/(count-1):0});setMessage('Trecho localizado no livro.');}
   else setMessage('Não foi possível localizar o trecho neste capítulo.');
  }
  h.scrollLeft=index*(width+GAP);setPages(count);setCurrent(index);
  measuring.current=false;
 }
 function queueMeasure(){measuring.current=true;clearTimeout(timer.current);timer.current=setTimeout(measure,0);}
 useLayoutEffect(()=>{const f=flow.current;if(!f)return;mountChapter(f,chapter.nodes);if(host.current)host.current.scrollLeft=0;measure();return()=>{clearTimeout(timer.current);};},[book,state.chapter]);
 useLayoutEffect(()=>{
  if(!flow.current)return;const unresolved=renderEpubHighlights(flow.current,state.chapter,marks);
  if(unresolved)setMessage(unresolved+' marcação(ões) sem correspondência no capítulo; nenhuma foi deslocada.');
  return clearEpubHighlights;
 },[book,state.chapter,marks]);
 useLayoutEffect(()=>{measure();return()=>clearTimeout(timer.current);},[state.font,state.family,state.margin,state.line,state.fraction,panel,toolbar,state.toc,tocOverride,marksOpen,fullscreen]);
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
 const chapterLengths=book.chapters.map(c=>Math.max(1,c.length));
 const global=virtualPosition(chapterLengths,state.chapter,state.fraction,atEnd);
 const totalChars=chapterLengths.reduce((a,b)=>a+b,0);
 const readChars=atEnd?totalChars:chapterLengths.slice(0,state.chapter).reduce((a,b)=>a+b,0)+(chapterLengths[state.chapter]??1)*Math.max(0,Math.min(1,state.fraction));
 const bookPercent=atEnd?100:Math.min(99,Math.max(0,Math.round((readChars/Math.max(1,totalChars))*100)));
 const title=book.toc.find(t=>t.chapter===state.chapter)?.label??'Seção '+(state.chapter+1);
 const tocVisible=!marksOpen&&state.toc&&(panel||tocOverride);
 function toggleToc(){
  if(marksOpen&&panel){setMarksOpen(false);update({toc:true});return;}
  if(tocVisible){update({toc:false});setTocOverride(false);return;}
  setMarksOpen(false);update({toc:true});if(!panel)setTocOverride(true);
 }
 const tocTree=buildTocTree(book.toc);
 function containsChapter(node:TocTreeNode<EpubToc>,ch:number):boolean{
  return node.entry.chapter===ch||node.children.some(c=>containsChapter(c,ch));
 }
 function isExpanded(node:TocTreeNode<EpubToc>):boolean{
  if(node.index in collapsedToc)return !collapsedToc[node.index];
  return containsChapter(node,state.chapter);
 }
 function toggleGroup(idx:number,currentlyExpanded:boolean){
  setCollapsedToc(prev=>({...prev,[idx]:currentlyExpanded}));
 }
 function renderTocNode(node:TocTreeNode<EpubToc>,level:number):React.ReactNode{
  const hasChildren=node.children.length>0;
  const expanded=hasChildren&&isExpanded(node);
  const selected=node.entry.chapter===state.chapter;
  return <div className="epub-toc-item" key={node.index}>
   <div className="epub-toc-row" style={{paddingLeft:Math.min(4,level)*12}}>
    {hasChildren&&<button type="button" className="epub-toc-caret" data-testid={'epub-toc-toggle-'+node.index} aria-expanded={expanded} aria-label={(expanded?'Recolher ':'Expandir ')+node.entry.label} onClick={()=>toggleGroup(node.index,expanded)}>{expanded?'▾':'▸'}</button>}
    <button type="button" data-testid={'epub-toc-'+node.index} aria-current={selected?'location':undefined} className={(selected?'selected':'')+(hasChildren?' epub-toc-parent':'')} onClick={()=>{if(hasChildren&&!expanded)toggleGroup(node.index,false);jump(node.entry);}}>{node.entry.label}</button>
   </div>
   {hasChildren&&expanded&&<div className="epub-toc-children" role="group" aria-label={node.entry.label}>{node.children.map(child=>renderTocNode(child,level+1))}</div>}
  </div>;
 }
 return <section className="epub-reader" data-testid="epub-reader" aria-label="Leitor EPUB">
  {toolbar&&!fullscreen&&<div className="epub-tools" data-testid="epub-tools" data-focus-zone="configurações EPUB" role="group" aria-label="Configurações de leitura EPUB">
   <div role="group" className="epub-font-group" aria-label="Ajuste de fonte"><label htmlFor="epub-font-control">Fonte</label><button type="button" className="button" data-testid="epub-font-down" aria-label="Reduzir tamanho da fonte" disabled={state.font<=FONT_MIN} onClick={()=>update({font:stepFontSize(state.font,-1)})}>−</button><select id="epub-font-control" data-testid="epub-font" aria-label="Tamanho da fonte" value={state.font} onChange={e=>update({font:normalizeSize(e.target.value)})}>{FONT_SIZES.map(n=><option value={n} key={n}>{n} pt</option>)}</select><button type="button" className="button" data-testid="epub-font-up" aria-label="Aumentar tamanho da fonte" disabled={state.font>=FONT_MAX} onClick={()=>update({font:stepFontSize(state.font,1)})}>+</button></div>
   <label>Família <select data-testid="epub-family" aria-label="Família tipográfica" value={state.family} onChange={e=>update({family:normalizeFont(e.target.value)})}>{Object.entries(FONT_LABELS).map(([key,label])=><option value={key} key={key}>{key==='original'?'Padrão do leitor':label}</option>)}</select></label>
   <label>Papel <select data-testid="epub-paper-select" value={state.paper} onChange={e=>update({paper:e.target.value as EpubReadingState['paper']})}><option value="light">Claro</option><option value="sepia">Sépia</option><option value="dark">Noturno</option><option value="black">Papel Escuro (Preto)</option></select></label>
   <label>Margens <select data-testid="epub-margin" value={state.margin} onChange={e=>update({margin:Number(e.target.value) as EpubReadingState['margin']})}><option value={8}>Estreitas</option><option value={24}>Normais</option><option value={64}>Largas</option></select></label>
   <label>Entrelinhas <select data-testid="epub-line" value={state.line} onChange={e=>update({line:Number(e.target.value) as EpubReadingState['line']})}><option value={1.2}>Compactas</option><option value={1.6}>Normais</option><option value={2}>Amplas</option></select></label>
  </div>}
  {toolbar&&!fullscreen&&<EpubMarkTools color={color} setColor={setColor} add={addMark} busy={busy||!loaded} message={message}/>}
  <div className="epub-body">
   {panel&&!fullscreen&&marksOpen&&<EpubMarkList marks={marks} busy={busy||!loaded} close={()=>setMarksOpen(false)} go={goMark} edit={(id,edit)=>changeMark({type:'edit',id,edit})} remove={id=>changeMark({type:'remove',id})} chapterTitle={n=>book.toc.find(t=>t.chapter===n)?.label??'Seção '+(n+1)}/>}

   {tocVisible&&<aside className="epub-outline" data-testid="epub-toc" data-focus-zone="sumário EPUB" aria-label="Sumário do EPUB"><strong>Sumário</strong>{tocTree.length?tocTree.map(n=>renderTocNode(n,0)):book.chapters.map((_,i)=><button key={i} onClick={()=>update({chapter:i,fraction:0})}>Seção {i+1}</button>)}</aside>}
   <div className="epub-paper" data-paper={state.paper} data-testid="epub-paper" style={{padding:'44px '+(state.margin+56)+'px'}}>
    <button type="button" className="epub-toc-fab" data-testid="epub-toc-hamburger" aria-label={tocVisible?'Recolher navegação de capítulos':'Expandir navegação de capítulos'} aria-pressed={tocVisible} title={tocVisible?'Recolher capítulos':'Expandir capítulos'} onClick={toggleToc}><span aria-hidden="true" className="hamburger-bars"><span/><span/><span/></span></button>
    <div className="epub-viewport" ref={host} data-testid="epub-viewport" tabIndex={0} data-focus-zone="leitura EPUB" role="region" aria-label={"Leitura EPUB, "+title+", página "+(current+1)+" de "+pages}>
     <div className="epub-flow" ref={flow} data-testid="epub-content" role="document" style={{fontSize:state.font+'pt',fontFamily:FONTS[state.family]||'"Segoe UI Light", "Segoe UI", system-ui, sans-serif',lineHeight:state.line}}/>
    </div>
    {fullscreen&&<div className="epub-fs-progress" data-testid="epub-fs-progress" aria-hidden="true">{bookPercent}%</div>}
   </div>
  </div>
  {!fullscreen&&<div className="epub-footer" data-focus-zone="navegação EPUB" role="group" aria-label="Navegação do EPUB">
   <button className="button" data-testid="epub-toc-toggle" aria-pressed={tocVisible} onClick={toggleToc}>Sumário</button>
   <button className="button" data-testid="epub-marks-toggle" aria-pressed={panel&&marksOpen} onClick={toggleMarks}>Marcações ({marks.length})</button>
   <button className="button" data-testid="epub-prev" disabled={state.chapter===0&&current===0} onClick={()=>turn('prev')}>‹ Anterior</button>
   <button className="button" data-testid="epub-next" disabled={atEnd} onClick={()=>turn('next')}>Próxima ›</button>
   <span className="epub-chapter-name" title={title}>{title}</span>
   <span data-testid="epub-section" role="status" aria-atomic="true">Seção: {current+1}/{pages}</span>
   <strong data-testid="epub-global" title="Posição de referência aproximada, em blocos de 1024 caracteres; não é paginação impressa.">Livro: {global.page}/{global.total} (virtual)</strong>
   <span className="epub-percent" data-testid="epub-percent" title="Porcentagem aproximada do livro lido">{bookPercent}% lido</span>
  </div>}
 </section>;
}
