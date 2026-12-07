import {restoreFocus} from '../../renderer/accessibility';
import React,{useEffect,useRef,useState} from 'react';
import type {PDFDocumentProxy} from 'pdfjs-dist';
import type {PdfState} from '../../renderer/shell-model';
import {pdfAccess} from './access-policy';
import {outline,type OutlineEntry} from './pdf-engine';
import {useStudy,type PageSurface} from './use-study';
import {useDrawing,StudyToolbar,StudyList} from './StudyTools';
import {pageRotation,rotateView} from './rotation-model';
import {boundedScale,readingScale,spreadPages,nextViewPage,MAX_CONTINUOUS_PAGES,type LayoutMode,type FitMode} from './view-model';
import {PdfThumbnails} from './PdfThumbnails';
import {PdfSurface} from './PdfSurface';
import type {SearchHighlight} from './search-model';
import {PdfContinuous} from './PdfContinuous';
type Patch=Partial<Pick<PdfState,'page'|'zoom'|'dark'|'rotation'|'fit'|'layout'>>;
export function PdfReader({doc,pdf,update,query,panel,toolbar,fullscreen=false,notebookTarget,onModified,onReadAsEpub,epubLoading=false}:{doc:PDFDocumentProxy,pdf:PdfState,update:(p:Patch)=>void,query:SearchHighlight|null,panel:boolean,toolbar:boolean,fullscreen?:boolean,notebookTarget?:{mark:string;seq:number},onModified?:()=>void,onReadAsEpub?:()=>void,epubLoading?:boolean}){
 const scroll=useRef<HTMLDivElement>(null),surfaces=useRef(new Map<number,PageSurface>());
 const pageInfo=useRef(new Map<number,{zoom:number,status:string}>());
 const [status,setStatus]=useState('Carregando página…'),[toc,setToc]=useState<OutlineEntry[]>([]),[tocOpen,setTocOpen]=useState(false),[input,setInput]=useState(String(pdf.page));
 const [rendered,setRendered]=useState(0),[effectiveZoom,setEffectiveZoom]=useState(pdf.zoom);
 const [thumbOpen,setThumbOpen]=useState(false),[thumbOverride,setThumbOverride]=useState(false);
 const [available,setAvailable]=useState({width:0,height:0});
 useEffect(()=>setThumbOverride(false),[panel]);
 const thumbnailsVisible=thumbOpen&&(panel||thumbOverride);
 function toggleThumbnails(){if(thumbnailsVisible){setThumbOpen(false);setThumbOverride(false);}else{setTocOpen(false);setThumbOpen(true);setThumbOverride(!panel);}}
 // Observe the reading area, not the canvas. Ignore unchanged measurements.
 useEffect(()=>{
  const el=scroll.current;if(!el)return;
  const measure=()=>{const style=getComputedStyle(el),width=Math.max(0,Math.floor(el.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)-4)),height=Math.max(0,Math.floor(el.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom)-4));setAvailable(a=>a.width===width&&a.height===height?a:{width,height});};
  const observer=new ResizeObserver(measure);observer.observe(el);measure();return()=>observer.disconnect();
 },[]);
 const fitWidth=pdf.fit==='manual'?0:pdf.layout==='spread'&&spreadPages(pdf.page,pdf.pages).length===2?Math.max(1,Math.floor((available.width-16)/2)):available.width,fitHeight=pdf.fit==='page'?Math.max(1,available.height-(pdf.layout==='single'?0:24)):0;
 const estimateBase=pdf.rotation%180===0?[612,792]:[792,612];
 const estimate=Math.min(8192,estimateBase[1]*boundedScale(readingScale(pdf.fit,pdf.zoom,estimateBase[0],estimateBase[1],fitWidth,fitHeight),estimateBase[0],estimateBase[1]));
 const configuration=[pdf.layout,pdf.zoom,pdf.fit,pdf.rotation,fitWidth,fitHeight].join(':');
 useEffect(()=>{pageInfo.current.clear();},[configuration]);
 const changeZoom=(delta:number)=>update({zoom:(pdf.fit==='manual'?pdf.zoom:effectiveZoom)+delta,fit:'manual'});
 const shownZoom=pdf.fit==='manual'?pdf.zoom:effectiveZoom;
 const access=pdfAccess(doc);
 const study=useStudy(pdf.key,pdf.page,shownZoom,rendered,surfaces,scroll,access.annotate,onModified);
 // A abertura explícita do painel de marcações independe de Meu Espaço (F7).
 const [panelOverride,setPanelOverride]=useState(false);
 useEffect(()=>setPanelOverride(false),[panel]);
 const annotationsVisible=study.open&&(panel||panelOverride);
 function toggleAnnotations(){
  if(annotationsVisible){study.setOpen(false);setPanelOverride(false);}
  else{study.setOpen(true);setPanelOverride(!panel);}
 }
 function closeAnnotations(){study.setOpen(false);setPanelOverride(false);restoreFocus(toolbar?'[data-testid=study-toggle]':'[data-testid=study-toggle-compact]');}
 const handledTarget=useRef<number|undefined>(undefined);
 useEffect(()=>{if(!notebookTarget||handledTarget.current===notebookTarget.seq)return;const mark=study.marks.find(m=>m.id===notebookTarget.mark);if(mark){handledTarget.current=notebookTarget.seq;study.setOpen(true);setPanelOverride(!panel);study.go(mark,update);}},[notebookTarget,study.marks]);
 const drawing=useDrawing(study,pdf.zoom,surfaces,toolbar,pdf.rotation,pdf.layout,pdf.page,configuration,scroll,access.annotate);
 useEffect(()=>{let live=true;setToc([]);outline(doc).then(t=>{if(live)setToc(t);}).catch(()=>{});return()=>{live=false;};},[doc]);
 useEffect(()=>{setInput(String(pdf.page));},[pdf.page]);
 function ready(n:number,zoom:number,status:string){pageInfo.current.set(n,{zoom,status});if(n===pdf.page){setEffectiveZoom(zoom);setStatus(status);}setRendered(r=>r+1);}
 useEffect(()=>{const info=pageInfo.current.get(pdf.page);setStatus(info?.status??'Carregando página…');if(info)setEffectiveZoom(info.zoom);},[pdf.page]);
 useEffect(()=>{if(pdf.layout!=='continuous')scroll.current?.scrollTo(0,0);},[pdf.layout,pdf.layout==='spread'?spreadPages(pdf.page,pdf.pages)[0]:pdf.page,doc,pdf.rotation,pdf.fit]);
 const renderPage=(n:number,onHeight?:(h:number)=>void)=><PdfSurface key={n} doc={doc} pdf={pdf} page={n} width={fitWidth} height={fitHeight} query={query} surfaces={surfaces} study={study} drawing={drawing} onActivate={page=>update({page})} onReady={(page,zoom,status,height)=>{ready(page,zoom,status);onHeight?.(height);}}/>;
 const turn=(direction:-1|1)=>update({page:nextViewPage(pdf.page,pdf.pages,pdf.layout,direction)});
 useEffect(()=>{
  const e=scroll.current;if(!e)return;
  const wheel=(ev:WheelEvent)=>{if(ev.ctrlKey){ev.preventDefault();if(ev.deltaY)changeZoom(ev.deltaY<0?10:-10);}};
  e.addEventListener('wheel',wheel,{passive:false});return()=>e.removeEventListener('wheel',wheel);
 },[pdf.zoom,pdf.fit,effectiveZoom,update]);
 const go=()=>{const page=Number(input);if(!Number.isInteger(page)||page<1||page>pdf.pages)return;update({page});setInput(String(page));};
 return <section className="pdf-reader" aria-label="Leitor PDF">
  {!fullscreen&&<div className="pdf-controls" data-focus-zone="controles PDF" role="group" aria-label="Navegação e visualização PDF">
   <button className="button" data-testid="pdf-toc" aria-controls={tocOpen?"pdf-outline":undefined} aria-expanded={tocOpen} onClick={()=>{setThumbOpen(false);setTocOpen(v=>!v);}}>Sumário</button>
   <button className="button" data-testid="pdf-thumbnails" aria-expanded={thumbnailsVisible} title="Mostrar miniaturas das páginas" onClick={toggleThumbnails}>Páginas</button>
   <button className="button" data-testid="pdf-prev" aria-label="Página anterior" disabled={pdf.layout==='spread'?spreadPages(pdf.page,pdf.pages)[0]===1:pdf.page===1} onClick={()=>turn(-1)}>‹</button>
   <form onSubmit={e=>{e.preventDefault();go();}}><input aria-label="Página atual" aria-describedby="pdf-page-help" required data-testid="pdf-page" type="number" min={1} max={pdf.pages} value={input} onChange={e=>setInput(e.target.value)}/><span data-testid="pdf-pagination" aria-label={"Total de "+pdf.pages+" páginas"}> / {pdf.pages}</span><button className="button" type="submit" data-testid="pdf-go-page" aria-label="Ir para a página informada">Ir</button><span className="a11y-only" id="pdf-page-help">Informe uma página de 1 a {pdf.pages} e pressione Enter ou Ir.</span></form>
   <button className="button" data-testid="pdf-next" aria-label="Próxima página" disabled={pdf.layout==='spread'?spreadPages(pdf.page,pdf.pages).at(-1)===pdf.pages:pdf.page===pdf.pages} onClick={()=>turn(1)}>›</button>
   <button className="button" data-testid="pdf-zoom-out" aria-label="Reduzir zoom" disabled={pdf.fit==='manual'&&pdf.zoom<=50} onClick={()=>changeZoom(shownZoom>200?-25:-10)}>−</button><span data-testid="pdf-zoom">{shownZoom}%</span><button className="button" data-testid="pdf-zoom-in" aria-label="Aumentar zoom" disabled={pdf.fit==='manual'&&pdf.zoom>=500} onClick={()=>changeZoom(shownZoom>=200?25:10)}>+</button>
   <select className="pdf-layout-select" data-testid="pdf-layout" aria-label="Modo de leitura" value={pdf.layout} onChange={e=>update({layout:e.target.value as LayoutMode})}><option value="single">Página única</option><option value="continuous" disabled={pdf.pages>MAX_CONTINUOUS_PAGES}>Rolagem contínua</option><option value="spread">Duas páginas</option></select>
   <div className="pdf-fit" role="group" aria-label="Ajuste de página"><select data-testid="pdf-fit" aria-label="Ajuste da visualização" value={pdf.fit} onChange={e=>update({fit:e.target.value as FitMode})}><option value="manual">Zoom manual</option><option value="width">Ajustar à largura</option><option value="page">Página inteira</option></select><button className="button" data-testid="pdf-actual-size" aria-label="Restaurar zoom para 100 por cento" title="Restaurar zoom manual a 100%" onClick={()=>update({fit:'manual',zoom:100})}>100%</button></div>
   <div className="pdf-rotation" role="group" aria-label="Rotação da visualização">
    <button className="button rotation-button" data-testid="pdf-rotate-left" aria-label="Girar visualização 90 graus à esquerda" title="Girar 90° à esquerda" onClick={()=>update({rotation:rotateView(pdf.rotation,-1)})}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10a9 9 0 1 1 3 9M3 3v7h7"/></svg></button>
    <button className="button rotation-button" data-testid="pdf-rotate-right" aria-label="Girar visualização 90 graus à direita" title="Girar 90° à direita" onClick={()=>update({rotation:rotateView(pdf.rotation,1)})}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 10a9 9 0 1 0-3 9M21 3v7h-7"/></svg></button>
    <button className="button" data-testid="pdf-rotate-reset" aria-label="Restaurar orientação original" title="Restaurar orientação original (somente visualização)" disabled={pdf.rotation===0} onClick={()=>update({rotation:0})}>{pdf.rotation}°</button>
   </div>
   {!toolbar&&access.annotate&&<button className="button" data-testid="study-toggle-compact" aria-expanded={annotationsVisible} aria-controls="study-panel" title="Abrir painel de marcações locais" onClick={toggleAnnotations}>Marcações ({study.marks.length})</button>}
   <button className="button" data-testid="pdf-dark" aria-pressed={pdf.dark} onClick={()=>update({dark:!pdf.dark})} title="Inverte visualmente a página, inclusive imagens; não altera o PDF">Papel {pdf.dark?'claro':'escuro'}</button>
   {onReadAsEpub&&<button className="button" data-testid="pdf-as-epub" disabled={epubLoading||!access.copy} onClick={onReadAsEpub} title="Visualizar este PDF em modo de leitura EPUB refluível (com papel escuro, fonte ajustável e imagens)">{epubLoading?'Preparando EPUB…':'Ler como EPUB'}</button>}
  </div>}
  <div className="a11y-only" data-testid="pdf-page-announcement" role="status" aria-live="polite" aria-atomic="true">Página {pdf.page} de {pdf.pages}</div>
  {toolbar&&access.annotate&&<StudyToolbar study={study} drawing={drawing} visible={annotationsVisible} toggle={toggleAnnotations}/>}
  {access.protected&&<div className="pdf-message" data-testid="pdf-protection-status" role="status">PDF protegido · {access.copy?"seleção permitida":"seleção bloqueada"} · {access.annotate?"anotações locais permitidas":"anotações bloqueadas"}{access.passwordRequired?" · somente leitura por senha":""}. Permissões não são DRM absoluto.</div>}
  <div className="pdf-body">{tocOpen&&<aside className="pdf-outline" id="pdf-outline" data-testid="pdf-outline" data-focus-zone="sumário PDF" aria-label="Sumário do PDF"><strong>Sumário do PDF</strong>{toc.length?toc.map((e,i)=><button key={i} data-testid={'outline-'+i} aria-current={e.page===pdf.page?"page":undefined} style={{paddingLeft:8+Math.min(5,e.depth)*12}} onClick={()=>update({page:e.page})}>{e.title} <small>p. {e.page}</small></button>):<p>Sem sumário interno disponível.</p>}</aside>}
  {thumbnailsVisible&&<PdfThumbnails doc={doc} page={pdf.page} pages={pdf.pages} rotation={pdf.rotation} dark={pdf.dark} go={page=>update({page})} close={()=>{setThumbOpen(false);setThumbOverride(false);restoreFocus('[data-testid=pdf-thumbnails]');}}/>}
  <div className={'pdf-scroll pdf-layout-'+pdf.layout} ref={scroll} tabIndex={0} role="region" aria-label={"Leitura PDF, página "+pdf.page+" de "+pdf.pages} data-focus-zone="leitura PDF" data-testid="pdf-scroll" onKeyDown={e=>{if(e.defaultPrevented||e.nativeEvent.isComposing||e.ctrlKey||e.altKey||e.metaKey||e.target instanceof HTMLElement&&e.target.matches('input,textarea,select,button'))return;if(pdf.layout==='continuous')return;
   if(e.key==='PageDown'||e.key==='PageUp'){e.preventDefault();if(!e.repeat)turn(e.key==='PageDown'?1:-1);}
   if(e.key==='Home'||e.key==='End'){e.preventDefault();update({page:e.key==='Home'?1:pdf.pages});}}}>
   {pdf.layout==='single'?renderPage(pdf.page):pdf.layout==='spread'?<div className="pdf-spread" data-testid="pdf-spread">{spreadPages(pdf.page,pdf.pages).map(n=><div className="pdf-spread-item" data-active={n===pdf.page} key={n}>{renderPage(n)}<div className="pdf-page-label">Página {n} de {pdf.pages}</div></div>)}</div>:<PdfContinuous key={configuration} page={pdf.page} pages={pdf.pages} estimate={estimate} scroll={scroll} onPage={page=>update({page})} render={renderPage}/>}
  </div>{access.annotate&&annotationsVisible&&<StudyList study={study} update={update} close={closeAnnotations} onSelectImage={drawing.setSelectedImage}/>}</div>
  {!fullscreen&&<div className="pdf-message" role="status" data-testid="pdf-status">{status||(access.annotate?'Texto selecionável · Ctrl+V cola imagem · Ctrl + rolagem: zoom · Ctrl+S: salvar cópia':'PDF protegido · somente leitura · Ctrl + rolagem: zoom')}</div>}
 </section>;
}
