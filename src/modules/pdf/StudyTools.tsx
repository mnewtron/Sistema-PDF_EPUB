import React,{useEffect,useRef,useState} from 'react';
import type {NewMark,StoredMark} from '../../shared/contracts';
import {canonicalPoint,displayPoint,displayRect,drawingBounds,type Geometry,type Point,type Rect} from './anchor-model';
import {FREE_TEXT_COLORS,TEXT_FONT_SIZES,measureText,normalizeFreeText,textAnchor,textMatrix,textOrigin} from './free-text-model';
import {RESIZE_HANDLES,canonicalRectFromDisplay,defaultImageRect,encodeImageBlobToDataUrl,moveDisplayRect,resizeDisplayRect,type ResizeHandle} from './image-annotation';
import {MARK_COLORS,useStudy,type SurfaceRegistry} from './use-study';
type Kind=NewMark['type'];
type DrawKind=Exclude<Kind,'image'>;
type Mode=DrawKind|'select';
type Study=ReturnType<typeof useStudy>;
export const LABELS:Record<Kind|'select',string>={select:'Selecionar',highlight:'Marca-texto',underline:'Sublinhar',strikeout:'Tachar texto',freehand:'Lápis livre',arrow:'Seta',rectangle:'Retângulo',ellipse:'Círculo / elipse',note:'Anotação',freetext:'Inserir texto livre',image:'Imagem'};
const TOOLBAR_MODES:readonly Mode[]=['select','highlight','underline','strikeout','freehand','arrow','rectangle','ellipse','note','freetext'];
const ICONS:Record<Mode|'image',React.ReactNode>={
 select:<path d="m5 3 14 11-7 1-3 7z"/>,
 highlight:<><path d="m6 15 9-11 5 4-9 11-5-4zM5 16l-2 5h7"/><path d="M2 23h20"/></>,
 underline:<><path d="M6 3v9a6 6 0 0 0 12 0V3M4 22h16"/></>,
 strikeout:<><path d="M17 5c-2-4-11-3-11 3 0 2 3 3 6 4s6 2 6 5c0 6-10 7-13 2M2 12h20"/></>,
 freehand:<path d="m4 16 12-12 4 4L8 20l-5 1zM14 6l4 4"/>,
 arrow:<path d="M4 20 20 4M11 4h9v9"/>,
 rectangle:<rect x="4" y="5" width="16" height="14" rx="1"/>,
 ellipse:<ellipse cx="12" cy="12" rx="9" ry="8"/>,
 freetext:<path d="M4 5h16M12 5v16M8 21h8"/>,
 note:<><path d="M4 4h16v12l-5 5H4zM8 8h8M8 12h8M15 21v-5h5"/></>,
 image:<><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 15-5-5L5 20"/></>
};
const isText=(m:Mode)=>m==='highlight'||m==='underline'||m==='strikeout';
type Drawing={type:DrawKind;points:Point[];page:number};
type ImageDrag={id:string;page:number;kind:'move'|ResizeHandle;startX:number;startY:number;startRect:Rect;paperW:number;paperH:number;g:Geometry;mark:StoredMark;moved:boolean;latestRect:Rect};
function anchorFor(type:DrawKind,page:number,pts:Point[]):NewMark['anchor']{
 const rect=drawingBounds(pts,type==='note'?.012:.001);
 return {page,rects:[rect],...(['arrow','freehand'].includes(type)?{points:pts}: {})};
}
function displayAngle(g:Geometry):0|90|180|270{
 const [a,b]=textMatrix(g);
 if(Math.abs(a)>=Math.abs(b))return a>=0?0:180;
 return b>0?90:270;
}
function visibleCenter(surface:{paper:HTMLDivElement;geometry:Geometry},scrollEl:HTMLDivElement|null):Point{
 const pr=surface.paper.getBoundingClientRect();
 if(!pr.width||!pr.height)return [0.5,0.5];
 let cx=pr.left+pr.width/2,cy=pr.top+pr.height/2;
 if(scrollEl){
  const sr=scrollEl.getBoundingClientRect();
  const left=Math.max(pr.left,sr.left),right=Math.min(pr.right,sr.right);
  const top=Math.max(pr.top,sr.top),bottom=Math.min(pr.bottom,sr.bottom);
  if(right>left+20&&bottom>top+20){cx=(left+right)/2;cy=(top+bottom)/2;}
 }
 return canonicalPoint(cx,cy,pr,surface.geometry)??[0.5,0.5];
}
function Mark({mark,rect,g,i=0,preview=false}:{mark:NewMark&{id:string},rect:Rect,g:Geometry,i?:number,preview?:boolean}){
 if(mark.type==='image')return null;
 const attr={'data-mark-id':preview?undefined:mark.id,'data-type':mark.type,'data-color':mark.color};
 const style={left:rect[0]*100+'%',top:rect[1]*100+'%',width:(rect[2]-rect[0])*100+'%',height:(rect[3]-rect[1])*100+'%'};
 if(mark.type==='freetext'){
  const size=mark.anchor.fontSize!,[x,y]=textOrigin(mark.anchor,g),w=g.viewport.width,h=g.viewport.height;
  return <svg className="study-freetext" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none"><g {...attr} transform={`matrix(${textMatrix(g).join(' ')})`} fill={FREE_TEXT_COLORS[mark.color]}><text x={x} y={y+size} fontSize={size} fontFamily="Arial, Helvetica, sans-serif" xmlSpace="preserve">{mark.quote.split('\n').map((line,j)=><tspan key={j} x={x} dy={j?size*1.35:0}>{line||' '}</tspan>)}</text></g></svg>;
 }
 if(mark.type==='arrow'||mark.type==='freehand'){
  const w=g.viewport.width,h=g.viewport.height,pts=(mark.anchor.points??[]).map(p=>{const [x,y]=displayPoint(p,g);return [x*w,y*h];});
  if(pts.length<2)return null;
  const a=pts[0],b=pts[pts.length-1],angle=Math.atan2(b[1]-a[1],b[0]-a[0]),len=11;
  const head=[[b[0]-len*Math.cos(angle-.5),b[1]-len*Math.sin(angle-.5)],b,[b[0]-len*Math.cos(angle+.5),b[1]-len*Math.sin(angle+.5)]];
  return <svg className="study-path" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none"><g {...attr}><polyline points={pts.map(p=>p.join(',')).join(' ')} />{mark.type==='arrow'&&<polyline points={head.map(p=>p.join(',')).join(' ')}/>}</g></svg>;
 }
 return <span {...attr} style={style} data-part={i}>{mark.type==='note'?'✎':null}</span>;
}
export function useDrawing(study:Study,zoom:number,surfaces:SurfaceRegistry,toolbar:boolean,rotation:number,layout:string,activePage:number,configuration:string,scroll?:React.RefObject<HTMLDivElement|null>,canAnnotate=true){
 const [mode,setMode]=useState<Mode>('select'),[draft,setDraft]=useState<Drawing|null>(null),[note,setNote]=useState<{point:Point;page:number}|null>(null),[noteText,setNoteText]=useState('');
 const [textColor,setTextColor]=useState<NewMark['color']>('black'),[fontSize,setFontSize]=useState(14),[editorError,setEditorError]=useState('');
 const [selectedImage,setSelectedImage]=useState<string|null>(null);
 const [liveImage,setLiveImage]=useState<{id:string;rect:Rect}|null>(null);
 const draw=useRef<Drawing|null>(null),pointer=useRef<number|null>(null);
 const imageDrag=useRef<ImageDrag|null>(null),imagePointer=useRef<number|null>(null);
 const activePageRef=useRef(activePage);activePageRef.current=activePage;
 const studyRef=useRef(study);studyRef.current=study;
 function cancel(){draw.current=null;pointer.current=null;setDraft(null);setNote(null);setNoteText('');setEditorError('');}
 function cancelImageDrag(){imageDrag.current=null;imagePointer.current=null;setLiveImage(null);}
 useEffect(()=>{cancel();cancelImageDrag();},[zoom,rotation,layout,configuration,layout==='single'?activePage:layout==='spread'?Math.floor((activePage-1)/2):0]);
 useEffect(()=>{if(!toolbar){setMode('select');cancel();}},[toolbar]);
 useEffect(()=>{if(selectedImage&&!study.marks.some(m=>m.id===selectedImage&&m.type==='image'))setSelectedImage(null);},[selectedImage,study.marks]);
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{
   if(e.defaultPrevented||e.isComposing)return;
   if(document.querySelector('dialog[open]'))return;
   const t=e.target;
   const editable=t instanceof HTMLElement&&(t.matches('input,textarea,select')||t.isContentEditable);
   if(e.key==='Escape'&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey){
    if(selectedImage){setSelectedImage(null);cancelImageDrag();}
    setMode('select');cancel();return;
   }
   if(!selectedImage||editable)return;
   const mark=studyRef.current.marks.find(m=>m.id===selectedImage&&m.type==='image');
   if(!mark)return;
   if((e.key==='Delete'||e.key==='Backspace')&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
    e.preventDefault();setSelectedImage(null);void studyRef.current.remove(mark.id);return;
   }
   if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
    const surf=surfaces.current.get(mark.page);if(!surf?.geometry)return;
    const disp=displayRect(mark.anchor.rects[0],surf.geometry);if(!disp)return;
    e.preventDefault();
    const step=e.shiftKey?0.02:0.005;
    const dx=e.key==='ArrowLeft'?-step:e.key==='ArrowRight'?step:0;
    const dy=e.key==='ArrowUp'?-step:e.key==='ArrowDown'?step:0;
    const next=canonicalRectFromDisplay(moveDisplayRect(disp,dx,dy),surf.geometry);
    if(next)void studyRef.current.edit(mark.id,{color:mark.color,note:mark.note,tag:mark.tag,anchor:{page:mark.page,rects:[next]}});
   }
  };
  window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
 },[selectedImage,surfaces]);
 async function insertImageBlob(blob:Blob,label?:string){
  if(!canAnnotate||studyRef.current.busy)return;
  const targetSurface=surfaces.current.get(activePageRef.current)??[...surfaces.current.values()].find(v=>v.geometry&&v.paper.dataset.ready==='true');
  if(!targetSurface?.geometry||targetSurface.paper.dataset.ready!=='true'){
   studyRef.current.setMessage('Aguarde a página terminar de carregar para inserir a imagem.');return;
  }
  try{
   studyRef.current.setMessage('Preparando imagem…');
   const {dataUrl,width,height}=await encodeImageBlobToDataUrl(blob);
   const g=targetSurface.geometry,[x0,y0,x1,y1]=g.view;
   const center=visibleCenter({paper:targetSurface.paper,geometry:g},scroll?.current??null);
   const rect=defaultImageRect(width,height,x1-x0,y1-y0,center);
   const quote=(label||'Imagem inserida').slice(0,120).trim()||'Imagem inserida';
   const id=await studyRef.current.save({type:'image',color:studyRef.current.color,anchor:{page:targetSurface.page,rects:[rect],image:dataUrl,imageSize:[width,height]},quote},{openPanel:false,message:'Imagem inserida. Arraste para mover, use as alças para redimensionar e Ctrl+S para salvar uma cópia do PDF.'});
   if(id){setMode('select');cancel();setSelectedImage(id);}
  }catch(err){
   studyRef.current.setMessage(err instanceof Error?err.message:'Não foi possível inserir a imagem.');
  }
 }
 useEffect(()=>{
  if(!canAnnotate)return;
  const onPaste=(e:ClipboardEvent)=>{
   if(e.defaultPrevented||document.querySelector('dialog[open]'))return;
   const t=e.target;
   if(t instanceof HTMLElement&&(t.matches('input,textarea,select')||t.isContentEditable))return;
   const dt=e.clipboardData;if(!dt)return;
   let blob:Blob|null=null,name='Imagem colada';
   for(const item of Array.from(dt.items??[])){
    if(item.kind==='file'&&item.type.startsWith('image/')){const f=item.getAsFile();if(f){blob=f;if(f.name)name=f.name;break;}}
   }
   if(!blob&&dt.files?.length){
    const f=Array.from(dt.files).find(file=>file.type.startsWith('image/'));
    if(f){blob=f;if(f.name)name=f.name;}
   }
   if(!blob)return;
   e.preventDefault();
   void insertImageBlob(blob,name);
  };
  window.addEventListener('paste',onPaste);return()=>window.removeEventListener('paste',onPaste);
 },[canAnnotate]);
 function startImageDrag(e:React.PointerEvent<HTMLElement>,mark:StoredMark,kind:'move'|ResizeHandle,g:Geometry){
  if(e.button!==0||studyRef.current.busy||draw.current)return;
  const paper=e.currentTarget.closest<HTMLElement>('[data-render-page]');if(!paper)return;
  const pr=paper.getBoundingClientRect();if(!pr.width||!pr.height)return;
  const startRect=(liveImage?.id===mark.id?liveImage.rect:null)??displayRect(mark.anchor.rects[0],g);if(!startRect)return;
  e.preventDefault();e.stopPropagation();
  window.getSelection()?.removeAllRanges();
  setSelectedImage(mark.id);
  imageDrag.current={id:mark.id,page:mark.page,kind,startX:e.clientX,startY:e.clientY,startRect,paperW:pr.width,paperH:pr.height,g,mark,moved:false,latestRect:startRect};
  imagePointer.current=e.pointerId;
  setLiveImage({id:mark.id,rect:startRect});
  try{e.currentTarget.setPointerCapture(e.pointerId);}catch{}
 }
 function moveImageDrag(e:React.PointerEvent<HTMLElement>){
  const d=imageDrag.current;if(!d||imagePointer.current!==e.pointerId)return;
  e.preventDefault();e.stopPropagation();
  const dx=(e.clientX-d.startX)/d.paperW,dy=(e.clientY-d.startY)/d.paperH;
  if(Math.abs(dx)>0.0005||Math.abs(dy)>0.0005)d.moved=true;
  const next=d.kind==='move'?moveDisplayRect(d.startRect,dx,dy):resizeDisplayRect(d.startRect,d.kind,dx,dy,!e.shiftKey,d.paperW,d.paperH);
  d.latestRect=next;
  setLiveImage({id:d.id,rect:next});
 }
 async function endImageDrag(e:React.PointerEvent<HTMLElement>){
  const d=imageDrag.current;if(!d||imagePointer.current!==e.pointerId)return;
  e.preventDefault();e.stopPropagation();
  imageDrag.current=null;imagePointer.current=null;
  const finalDisp=d.latestRect;
  if(!d.moved){setLiveImage(cur=>cur?.id===d.id?null:cur);return;}
  const nextCanonical=canonicalRectFromDisplay(finalDisp,d.g);
  if(!nextCanonical){setLiveImage(cur=>cur?.id===d.id?null:cur);return;}
  // Keep liveImage visible during IPC persistence to avoid any snap-back flicker.
  await studyRef.current.edit(d.mark.id,{color:d.mark.color,note:d.mark.note,tag:d.mark.tag,anchor:{page:d.mark.page,rects:[nextCanonical]}});
  if(!imageDrag.current)setLiveImage(cur=>cur?.id===d.id?null:cur);
 }
 function activate(m:Mode){cancel();setSelectedImage(null);setMode(m);if(m!=='select'&&isText(m)&&study.pickSelection())void study.add(m);else{window.getSelection()?.removeAllRanges();study.setMessage(m==='select'?'Seleção e cópia de texto. Cole imagens com Ctrl+V ou use Inserir imagem.':isText(m)?'Selecione o texto com o mouse. '+LABELS[m]+' permanece ativo.':m==='freetext'?'Clique na página e digite o texto visível.':m==='note'?'Clique na página e escreva sua anotação.':'Clique e arraste sobre a página. '+LABELS[m]+' permanece ativo.');}}
 function textUp(e:React.PointerEvent){if(e.button===0&&isText(mode)){requestAnimationFrame(()=>{if(study.pickSelection())void study.add(mode as DrawKind);});}}
 function target(e:React.PointerEvent){const n=Number(e.currentTarget.closest<HTMLElement>('[data-render-page]')?.dataset.renderPage),v=surfaces.current.get(n);return v?.geometry&&v.paper.dataset.ready==='true'?{page:n,point:canonicalPoint(e.clientX,e.clientY,v.paper.getBoundingClientRect(),v.geometry)}:null;}
 function down(e:React.PointerEvent<HTMLDivElement>){
  if(e.button!==0||study.busy||note||mode==='select'||isText(mode))return;
  const t=target(e),p=t?.point;if(!p||!t)return;e.preventDefault();window.getSelection()?.removeAllRanges();
  if(mode==='note'||mode==='freetext'){setEditorError('');setNote({point:p,page:t.page});setNoteText('');return;}
  draw.current={type:mode,points:[p],page:t.page};pointer.current=e.pointerId;setDraft(draw.current);
  try{e.currentTarget.setPointerCapture(e.pointerId);}catch{}
 }
 function move(e:React.PointerEvent){const d=draw.current;if(!d||pointer.current!==e.pointerId)return;const t=target(e),p=t?.point;if(!p||t?.page!==d.page)return;
  if(d.type==='freehand'){const last=d.points.at(-1)!;if(Math.hypot(p[0]-last[0],p[1]-last[1])<.0015)return;d.points=d.points.length>=255?[...d.points.filter((_,i)=>i%2===0),p]:[...d.points,p];}
  else d.points=[d.points[0],p];
  setDraft({...d});
 }
 function up(e:React.PointerEvent){const d=draw.current;if(!d||pointer.current!==e.pointerId)return;const t=target(e),p=t?.page===d.page?t.point:null;draw.current=null;pointer.current=null;setDraft(null);
  if(!p)return;const pts=d.type==='freehand'?[...d.points.slice(0,255),p]:[d.points[0],p];
  const a=pts[0],b=pts.at(-1)!;if((d.type==='rectangle'||d.type==='ellipse')?(Math.abs(b[0]-a[0])<.003||Math.abs(b[1]-a[1])<.003):!pts.some(v=>Math.hypot(v[0]-a[0],v[1]-a[1])>.003))return;
  void study.save({type:d.type,color:study.color,anchor:anchorFor(d.type,d.page,pts),quote:''});
 }
 return {mode,activate,textUp,drawSurface:mode!=='select'&&!isText(mode),down,move,up,cancel,preview:draft?{type:draft.type,color:study.color,anchor:anchorFor(draft.type,draft.page,draft.points),quote:'',id:'preview'}:null,
  selectedImage,setSelectedImage,liveImage,insertImageBlob,startImageDrag,moveImageDrag,endImageDrag,cancelImageDrag,
  note,noteText,setNoteText,textColor,setTextColor,fontSize,setFontSize,editorError,saveNote:async()=>{
   if(!note||!noteText.trim())return;
   try{
    let mark:NewMark;
    if(mode==='freetext'){
     const g=surfaces.current.get(note.page)?.geometry;if(!g)throw Error('Página indisponível.');
     const [x0,y0,x1,y1]=g.view,quote=normalizeFreeText(noteText);
     mark={type:'freetext',color:textColor,quote,anchor:textAnchor(note.page,note.point,[x1-x0,y1-y0],fontSize,quote,measureText)};
    }else mark={type:'note',color:study.color,anchor:anchorFor('note',note.page,[note.point]),quote:'',note:noteText.trim()};
    if(await study.save(mark)){setNote(null);setNoteText('');setEditorError('');}else setEditorError('Não foi possível salvar. Consulte a mensagem de status.');
   }catch(e){setEditorError(e instanceof Error?e.message:'Texto inválido.');}
  }};
}
type DrawingState=ReturnType<typeof useDrawing>;
export function StudyToolbar({study,drawing,visible,toggle}:{study:Study;drawing:DrawingState;visible:boolean;toggle:()=>void}){
 const fileInput=useRef<HTMLInputElement>(null);
 return <div className="study-tools" data-testid="study-tools" data-focus-zone="anotações PDF" role="group" aria-label="Ferramentas de anotação PDF">
 <strong>Anotar PDF</strong>
 <div className="study-palette" role="group" aria-label="Ferramentas de anotação">
 {TOOLBAR_MODES.map(m=><button key={m} className="study-brush" data-testid={'study-'+m} aria-label={LABELS[m]} title={LABELS[m]} aria-pressed={drawing.mode===m} disabled={study.busy} onMouseDown={e=>e.preventDefault()} onClick={()=>drawing.activate(m)}><svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{ICONS[m]}</svg></button>)}
 <button type="button" className="study-brush" data-testid="study-image" aria-label="Inserir imagem" title="Inserir imagem externa (PNG, JPG, WebP) ou cole com Ctrl+V" disabled={study.busy} onMouseDown={e=>e.preventDefault()} onClick={()=>{if(fileInput.current){fileInput.current.value='';fileInput.current.click();}}}><svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{ICONS.image}</svg></button>
 <input ref={fileInput} className="a11y-only" data-testid="study-image-input" type="file" tabIndex={-1} aria-hidden="true" accept="image/png,image/jpeg,image/webp,image/gif,image/bmp" onChange={e=>{const f=e.target.files?.[0];if(f)void drawing.insertImageBlob(f,f.name);e.target.value='';}}/>
 </div>
 <label>Cor <select data-testid="study-color" aria-label="Cor da marcação" value={drawing.mode==='freetext'?drawing.textColor:study.color} onChange={e=>drawing.mode==='freetext'?drawing.setTextColor(e.target.value as NewMark['color']):study.setColor(e.target.value as NewMark['color'])}>{Object.entries(MARK_COLORS).filter(([k])=>drawing.mode==='freetext'||!['black','red'].includes(k)).map(([k,label])=><option key={k} value={k}>{label}</option>)}</select></label>
 {drawing.mode==='freetext'&&<label>Tamanho <select data-testid="study-text-size" aria-label="Tamanho do texto em pontos" value={drawing.fontSize} onChange={e=>drawing.setFontSize(Number(e.target.value))}>{TEXT_FONT_SIZES.map(n=><option key={n} value={n}>{n} pt</option>)}</select></label>}
 <button className="button" data-testid="study-toggle" aria-expanded={visible} aria-controls="study-panel" title="Abrir ou recolher o painel de comentários, etiquetas e marcações" onClick={toggle}>Marcações ({study.marks.length})</button>
 <span role="status" data-testid="study-status">{drawing.mode!=='select'&&<b>{LABELS[drawing.mode]} · </b>}{study.message}</span>
 </div>;
}
function ImageMarkBox({mark,rect,g,drawing,study}:{mark:StoredMark;rect:Rect;g:Geometry;drawing:DrawingState;study:Study}){
 const selected=drawing.selectedImage===mark.id;
 const shown=drawing.liveImage?.id===mark.id?drawing.liveImage.rect:rect;
 const angle=displayAngle(g);
 const style={left:shown[0]*100+'%',top:shown[1]*100+'%',width:(shown[2]-shown[0])*100+'%',height:(shown[3]-shown[1])*100+'%'};
 const src=mark.anchor.image??'';
 return <div className={'study-image-item'+(selected?' selected':'')} data-mark-id={mark.id} data-type="image" data-testid="study-image-item" style={style} onPointerDown={e=>drawing.startImageDrag(e,mark,'move',g)} onPointerMove={drawing.moveImageDrag} onPointerUp={drawing.endImageDrag} onPointerCancel={drawing.cancelImageDrag} title={selected?'Arraste para mover · cantos mantêm proporção (Shift = livre) · Del exclui':'Clique para mover ou redimensionar'}>
  {angle===90||angle===270?<svg className="study-image-media" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><image href={src} x="0" y="0" width="100" height="100" preserveAspectRatio="none" transform={angle===90?'translate(100 0) rotate(90)':'translate(0 100) rotate(270)'}/></svg>:<img className={'study-image-media'+(angle===180?' rot-180':'')} src={src} alt={mark.quote||'Imagem inserida'} draggable={false}/>}
  {selected&&<>
   {RESIZE_HANDLES.map(h=><button key={h} type="button" tabIndex={-1} className={'study-image-handle handle-'+h} data-handle={h} data-testid={'study-image-handle-'+h} aria-label={'Redimensionar imagem ('+h+')'} onPointerDown={e=>drawing.startImageDrag(e,mark,h,g)} onPointerMove={drawing.moveImageDrag} onPointerUp={drawing.endImageDrag} onPointerCancel={drawing.cancelImageDrag}/>)}
   <div className={'study-image-actions'+(shown[1]<0.06?' inside':'')} onPointerDown={e=>e.stopPropagation()}>
    <button type="button" className="study-image-del" data-testid="study-image-remove" aria-label="Remover imagem" title="Remover imagem (Del)" onClick={e=>{e.stopPropagation();drawing.setSelectedImage(null);void study.remove(mark.id);}}>✕</button>
   </div>
  </>}
 </div>;
}
export function StudyOverlay({study,drawing,g,page}:{study:Study;drawing:DrawingState;g:Geometry|null;page:number}){
 const overlays=study.overlaysFor(page,g),preview=drawing.preview?.anchor.page===page?drawing.preview:null,note=drawing.note?.page===page?drawing.note:null;
 const rect=g&&preview?displayRect(preview.anchor.rects[0],g):null;
 const notePoint=g&&note?displayPoint(note.point,g):null;
 const imageOverlays=overlays.filter(o=>o.mark.type==='image');
 return <><div className="study-overlay" aria-hidden="true">{g&&overlays.map(({mark,rect,i})=><Mark key={mark.id+'-'+i} mark={mark} rect={rect} g={g} i={i}/>)}{overlays.filter(o=>o.mark.id===study.focused).map(({mark,rect,i})=><div key={mark.id+'-focus-'+i} className="study-focus" data-testid="study-focus" style={{left:rect[0]*100+'%',top:rect[1]*100+'%',width:(rect[2]-rect[0])*100+'%',height:(rect[3]-rect[1])*100+'%'}}/>)}{g&&rect&&preview&&<Mark mark={preview} rect={rect} g={g} preview/>}</div>
 {g&&imageOverlays.length>0&&<div className={'study-image-layer'+(drawing.drawSurface?' drawing':'')} data-testid="study-image-layer">{imageOverlays.map(({mark,rect})=><ImageMarkBox key={mark.id} mark={mark} rect={rect} g={g} drawing={drawing} study={study}/>)}</div>}
 {drawing.drawSurface&&<div className="study-draw-surface" data-testid="study-draw-surface" onPointerDown={drawing.down} onPointerMove={drawing.move} onPointerUp={drawing.up} onPointerCancel={drawing.cancel} onLostPointerCapture={()=>{if(drawing.preview)drawing.cancel();}}/>}
 {note&&<form className="study-note-editor" style={g&&notePoint?{left:Math.max(4,Math.min(g.viewport.width-280,notePoint[0]*g.viewport.width+15)),top:Math.max(4,Math.min(g.viewport.height-200,notePoint[1]*g.viewport.height-30))}:undefined} data-testid="study-note-editor" onSubmit={e=>{e.preventDefault();void drawing.saveNote();}}><strong>{drawing.mode==='freetext'?'Inserir texto livre':'Nova anotação'}</strong><textarea aria-label="Texto da anotação" data-testid="study-note-text" autoFocus rows={4} maxLength={drawing.mode==='freetext'?1000:4000} required value={drawing.noteText} onChange={e=>drawing.setNoteText(e.target.value)}/>{drawing.editorError&&<span role="alert">{drawing.editorError}</span>}<div><button type="submit" className="button" disabled={study.busy||!drawing.noteText.trim()} data-testid="study-note-save">Salvar</button> <button type="button" className="button" onClick={drawing.cancel}>Cancelar</button></div></form>}
 </>;
}
function StudyItem({mark:m,study,update,onSelectImage}:{mark:StoredMark,study:Study,update:(p:{page:number})=>void,onSelectImage?:(id:string|null)=>void}){
 const [editing,setEditing]=useState(false),[note,setNote]=useState(m.note),[tag,setTag]=useState(m.tag),[color,setColor]=useState(m.color),[quote,setQuote]=useState(m.quote),[size,setSize]=useState(m.anchor.fontSize??14),[error,setError]=useState('');
 return <article className="study-item" data-study-id={m.id} data-study-type={m.type} data-selected={study.focused===m.id}><button className="study-jump" data-testid="study-jump" title="Ir à marcação no documento" onClick={()=>{study.go(m,update);if(m.type==='image')onSelectImage?.(m.id);}}><small>p. {m.page} · {LABELS[m.type]} · {MARK_COLORS[m.color]}</small><span>{m.quote||m.note||LABELS[m.type]}</span>{m.quote&&m.note&&<small>Nota: {m.note}</small>}{m.tag&&<small>Etiqueta: {m.tag}</small>}<small className="study-goto">Ir à marcação ↗</small></button>
 {editing?<form className="study-edit" onSubmit={async e=>{e.preventDefault();try{const edit=m.type==='freetext'?{note,tag,color,quote:normalizeFreeText(quote),anchor:textAnchor(m.page,[m.anchor.rects[0][0],m.anchor.rects[0][1]],m.anchor.pageSize!,size,quote,measureText)}:{note,tag,color};if(await study.edit(m.id,edit))setEditing(false);else setError('Não foi possível salvar as alterações.');}catch(e){setError(e instanceof Error?e.message:'Texto inválido.');}}}>{m.type==='freetext'&&<><label>Texto visível<textarea autoFocus data-testid="study-edit-text" maxLength={1000} rows={4} required value={quote} onChange={e=>setQuote(e.target.value)}/></label><label>Tamanho<select data-testid="study-edit-size" value={size} onChange={e=>setSize(Number(e.target.value))}>{TEXT_FONT_SIZES.map(n=><option key={n} value={n}>{n} pt</option>)}</select></label></>}{error&&<span role="alert">{error}</span>}<label>Comentário / nota<textarea autoFocus={m.type!=='freetext'} aria-label="Comentário ou nota" rows={3} data-testid="study-edit-note" maxLength={4000} value={note} required={m.type==='note'} onChange={e=>setNote(e.target.value)}/></label><label>Etiqueta<input data-testid="study-edit-tag" placeholder="Ex.: Revisão" maxLength={100} value={tag} onChange={e=>setTag(e.target.value)}/></label><label>Cor<select data-testid="study-edit-color" aria-label="Cor da marcação" value={color} onChange={e=>setColor(e.target.value as NewMark['color'])}>{Object.entries(MARK_COLORS).filter(([k])=>m.type==='freetext'||!['black','red'].includes(k)).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><button className="button" data-testid="study-edit-save" disabled={study.busy||(m.type==='note'&&!note.trim())}>Salvar alterações</button><button className="button" type="button" onClick={()=>setEditing(false)}>Cancelar</button></form>:<div className="study-actions"><button className="button" data-testid="study-edit" title="Editar comentário, etiqueta e cor" disabled={study.busy} onClick={()=>{setNote(m.note);setTag(m.tag);setColor(m.color);setQuote(m.quote);setSize(m.anchor.fontSize??14);setError('');setEditing(true);}}>Editar</button><button className="button" data-testid="study-remove" aria-label={'Excluir marcação da página '+m.page} disabled={study.busy} onClick={()=>void study.remove(m.id)}>Excluir</button></div>}</article>;
}
export function StudyList({study,update,close,onSelectImage}:{study:Study,update:(p:{page:number})=>void,close:()=>void,onSelectImage?:(id:string|null)=>void}){
 return <aside className="study-list" id="study-panel" data-testid="study-list" data-focus-zone="painel marcações" aria-label="Marcações e comentários"><div className="study-list-head"><strong>Marcações ({study.marks.length})</strong><button className="button" aria-label="Recolher marcações" onClick={close}>×</button></div><p className="study-help">Clique em um item para localizar. Use Editar para texto livre, comentários, etiquetas e cor.</p><p role="status" className="study-feedback">{study.message}</p>{!study.marks.length&&<p>Nenhuma marcação neste PDF.</p>}{study.marks.map(m=><StudyItem key={m.id} mark={m} study={study} update={update} onSelectImage={onSelectImage}/>)}</aside>;
}
