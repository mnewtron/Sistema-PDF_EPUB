import React,{useEffect,useRef,useState} from 'react';
import type {NewMark,StoredMark} from '../../shared/contracts';
import {canonicalPoint,displayPoint,displayRect,drawingBounds,type Geometry,type Point,type Rect} from './anchor-model';
import {FREE_TEXT_COLORS,TEXT_FONT_SIZES,measureText,normalizeFreeText,textAnchor,textMatrix,textOrigin} from './free-text-model';
import {MARK_COLORS,useStudy,type SurfaceRegistry} from './use-study';
type Kind=NewMark['type'];
type Mode=Kind|'select';
type Study=ReturnType<typeof useStudy>;
export const LABELS:Record<Mode,string>={select:'Selecionar',highlight:'Marca-texto',underline:'Sublinhar',strikeout:'Tachar texto',freehand:'Lápis livre',arrow:'Seta',rectangle:'Retângulo',ellipse:'Círculo / elipse',note:'Anotação',freetext:'Inserir texto livre'};
const ICONS:Record<Mode,React.ReactNode>={
 select:<path d="m5 3 14 11-7 1-3 7z"/>,
 highlight:<><path d="m6 15 9-11 5 4-9 11-5-4zM5 16l-2 5h7"/><path d="M2 23h20"/></>,
 underline:<><path d="M6 3v9a6 6 0 0 0 12 0V3M4 22h16"/></>,
 strikeout:<><path d="M17 5c-2-4-11-3-11 3 0 2 3 3 6 4s6 2 6 5c0 6-10 7-13 2M2 12h20"/></>,
 freehand:<path d="m4 16 12-12 4 4L8 20l-5 1zM14 6l4 4"/>,
 arrow:<path d="M4 20 20 4M11 4h9v9"/>,
 rectangle:<rect x="4" y="5" width="16" height="14" rx="1"/>,
 ellipse:<ellipse cx="12" cy="12" rx="9" ry="8"/>,
 freetext:<path d="M4 5h16M12 5v16M8 21h8"/>,
 note:<><path d="M4 4h16v12l-5 5H4zM8 8h8M8 12h8M15 21v-5h5"/></>
};
const isText=(m:Mode)=>m==='highlight'||m==='underline'||m==='strikeout';
type Drawing={type:Kind;points:Point[];page:number};
function anchorFor(type:Kind,page:number,pts:Point[]):NewMark['anchor']{
 const rect=drawingBounds(pts,type==='note'?.012:.001);
 return {page,rects:[rect],...(['arrow','freehand'].includes(type)?{points:pts}: {})};
}
function Mark({mark,rect,g,i=0,preview=false}:{mark:NewMark&{id:string},rect:Rect,g:Geometry,i?:number,preview?:boolean}){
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
export function useDrawing(study:Study,zoom:number,surfaces:SurfaceRegistry,toolbar:boolean,rotation:number,layout:string,activePage:number,configuration:string){
 const [mode,setMode]=useState<Mode>('select'),[draft,setDraft]=useState<Drawing|null>(null),[note,setNote]=useState<{point:Point;page:number}|null>(null),[noteText,setNoteText]=useState('');
 const [textColor,setTextColor]=useState<NewMark['color']>('black'),[fontSize,setFontSize]=useState(14),[editorError,setEditorError]=useState('');
 const draw=useRef<Drawing|null>(null),pointer=useRef<number|null>(null);
 function cancel(){draw.current=null;pointer.current=null;setDraft(null);setNote(null);setNoteText('');setEditorError('');}
 useEffect(()=>{cancel();},[zoom,rotation,layout,configuration,layout==='single'?activePage:layout==='spread'?Math.floor((activePage-1)/2):0]);
 useEffect(()=>{if(!toolbar){setMode('select');cancel();}},[toolbar]);
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!e.repeat&&!e.isComposing&&!e.defaultPrevented&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey){setMode('select');cancel();}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[]);
 function activate(m:Mode){cancel();setMode(m);if(m!=='select'&&isText(m)&&study.pickSelection())void study.add(m);else{window.getSelection()?.removeAllRanges();study.setMessage(m==='select'?'Seleção e cópia de texto.':isText(m)?'Selecione o texto com o mouse. '+LABELS[m]+' permanece ativo.':m==='freetext'?'Clique na página e digite o texto visível.':m==='note'?'Clique na página e escreva sua anotação.':'Clique e arraste sobre a página. '+LABELS[m]+' permanece ativo.');}}
 function textUp(e:React.PointerEvent){if(e.button===0&&isText(mode)){requestAnimationFrame(()=>{if(study.pickSelection())void study.add(mode as Kind);});}}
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
 return <div className="study-tools" data-testid="study-tools" data-focus-zone="anotações PDF" role="group" aria-label="Ferramentas de anotação PDF">
 <strong>Anotar PDF</strong>
 <div className="study-palette" role="group" aria-label="Ferramentas de anotação">
 {(Object.keys(LABELS) as Mode[]).map(m=><button key={m} className="study-brush" data-testid={'study-'+m} aria-label={LABELS[m]} title={LABELS[m]} aria-pressed={drawing.mode===m} disabled={study.busy} onMouseDown={e=>e.preventDefault()} onClick={()=>drawing.activate(m)}><svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{ICONS[m]}</svg></button>)}
 </div>
 <label>Cor <select data-testid="study-color" aria-label="Cor da marcação" value={drawing.mode==='freetext'?drawing.textColor:study.color} onChange={e=>drawing.mode==='freetext'?drawing.setTextColor(e.target.value as NewMark['color']):study.setColor(e.target.value as NewMark['color'])}>{Object.entries(MARK_COLORS).filter(([k])=>drawing.mode==='freetext'||!['black','red'].includes(k)).map(([k,label])=><option key={k} value={k}>{label}</option>)}</select></label>
 {drawing.mode==='freetext'&&<label>Tamanho <select data-testid="study-text-size" aria-label="Tamanho do texto em pontos" value={drawing.fontSize} onChange={e=>drawing.setFontSize(Number(e.target.value))}>{TEXT_FONT_SIZES.map(n=><option key={n} value={n}>{n} pt</option>)}</select></label>}
 <button className="button" data-testid="study-toggle" aria-expanded={visible} aria-controls="study-panel" title="Abrir ou recolher o painel de comentários, etiquetas e marcações" onClick={toggle}>Marcações ({study.marks.length})</button>
 <span role="status" data-testid="study-status">{drawing.mode!=='select'&&<b>{LABELS[drawing.mode]} · </b>}{study.message}</span>
 </div>;
}
export function StudyOverlay({study,drawing,g,page}:{study:Study;drawing:DrawingState;g:Geometry|null;page:number}){
 const overlays=study.overlaysFor(page,g),preview=drawing.preview?.anchor.page===page?drawing.preview:null,note=drawing.note?.page===page?drawing.note:null;
 const rect=g&&preview?displayRect(preview.anchor.rects[0],g):null;
 const notePoint=g&&note?displayPoint(note.point,g):null;
 return <><div className="study-overlay" aria-hidden="true">{g&&overlays.map(({mark,rect,i})=><Mark key={mark.id+'-'+i} mark={mark} rect={rect} g={g} i={i}/>)}{overlays.filter(o=>o.mark.id===study.focused).map(({mark,rect,i})=><div key={mark.id+'-focus-'+i} className="study-focus" data-testid="study-focus" style={{left:rect[0]*100+'%',top:rect[1]*100+'%',width:(rect[2]-rect[0])*100+'%',height:(rect[3]-rect[1])*100+'%'}}/>)}{g&&rect&&preview&&<Mark mark={preview} rect={rect} g={g} preview/>}</div>
 {drawing.drawSurface&&<div className="study-draw-surface" data-testid="study-draw-surface" onPointerDown={drawing.down} onPointerMove={drawing.move} onPointerUp={drawing.up} onPointerCancel={drawing.cancel} onLostPointerCapture={()=>{if(drawing.preview)drawing.cancel();}}/>}
 {note&&<form className="study-note-editor" style={g&&notePoint?{left:Math.max(4,Math.min(g.viewport.width-280,notePoint[0]*g.viewport.width+15)),top:Math.max(4,Math.min(g.viewport.height-200,notePoint[1]*g.viewport.height-30))}:undefined} data-testid="study-note-editor" onSubmit={e=>{e.preventDefault();void drawing.saveNote();}}><strong>{drawing.mode==='freetext'?'Inserir texto livre':'Nova anotação'}</strong><textarea aria-label="Texto da anotação" data-testid="study-note-text" autoFocus rows={4} maxLength={drawing.mode==='freetext'?1000:4000} required value={drawing.noteText} onChange={e=>drawing.setNoteText(e.target.value)}/>{drawing.editorError&&<span role="alert">{drawing.editorError}</span>}<div><button type="submit" className="button" disabled={study.busy||!drawing.noteText.trim()} data-testid="study-note-save">Salvar</button> <button type="button" className="button" onClick={drawing.cancel}>Cancelar</button></div></form>}
 </>;
}
function StudyItem({mark:m,study,update}:{mark:StoredMark,study:Study,update:(p:{page:number})=>void}){
 const [editing,setEditing]=useState(false),[note,setNote]=useState(m.note),[tag,setTag]=useState(m.tag),[color,setColor]=useState(m.color),[quote,setQuote]=useState(m.quote),[size,setSize]=useState(m.anchor.fontSize??14),[error,setError]=useState('');
 return <article className="study-item" data-study-id={m.id} data-study-type={m.type} data-selected={study.focused===m.id}><button className="study-jump" data-testid="study-jump" title="Ir à marcação no documento" onClick={()=>study.go(m,update)}><small>p. {m.page} · {LABELS[m.type]} · {MARK_COLORS[m.color]}</small><span>{m.quote||m.note||LABELS[m.type]}</span>{m.quote&&m.note&&<small>Nota: {m.note}</small>}{m.tag&&<small>Etiqueta: {m.tag}</small>}<small className="study-goto">Ir à marcação ↗</small></button>
 {editing?<form className="study-edit" onSubmit={async e=>{e.preventDefault();try{const edit=m.type==='freetext'?{note,tag,color,quote:normalizeFreeText(quote),anchor:textAnchor(m.page,[m.anchor.rects[0][0],m.anchor.rects[0][1]],m.anchor.pageSize!,size,quote,measureText)}:{note,tag,color};if(await study.edit(m.id,edit))setEditing(false);else setError('Não foi possível salvar as alterações.');}catch(e){setError(e instanceof Error?e.message:'Texto inválido.');}}}>{m.type==='freetext'&&<><label>Texto visível<textarea autoFocus data-testid="study-edit-text" maxLength={1000} rows={4} required value={quote} onChange={e=>setQuote(e.target.value)}/></label><label>Tamanho<select data-testid="study-edit-size" value={size} onChange={e=>setSize(Number(e.target.value))}>{TEXT_FONT_SIZES.map(n=><option key={n} value={n}>{n} pt</option>)}</select></label></>}{error&&<span role="alert">{error}</span>}<label>Comentário / nota<textarea autoFocus={m.type!=='freetext'} aria-label="Comentário ou nota" rows={3} data-testid="study-edit-note" maxLength={4000} value={note} required={m.type==='note'} onChange={e=>setNote(e.target.value)}/></label><label>Etiqueta<input data-testid="study-edit-tag" placeholder="Ex.: Revisão" maxLength={100} value={tag} onChange={e=>setTag(e.target.value)}/></label><label>Cor<select data-testid="study-edit-color" aria-label="Cor da marcação" value={color} onChange={e=>setColor(e.target.value as NewMark['color'])}>{Object.entries(MARK_COLORS).filter(([k])=>m.type==='freetext'||!['black','red'].includes(k)).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><button className="button" data-testid="study-edit-save" disabled={study.busy||(m.type==='note'&&!note.trim())}>Salvar alterações</button><button className="button" type="button" onClick={()=>setEditing(false)}>Cancelar</button></form>:<div className="study-actions"><button className="button" data-testid="study-edit" title="Editar comentário, etiqueta e cor" disabled={study.busy} onClick={()=>{setNote(m.note);setTag(m.tag);setColor(m.color);setQuote(m.quote);setSize(m.anchor.fontSize??14);setError('');setEditing(true);}}>Editar</button><button className="button" data-testid="study-remove" aria-label={'Excluir marcação da página '+m.page} disabled={study.busy} onClick={()=>void study.remove(m.id)}>Excluir</button></div>}</article>;
}
export function StudyList({study,update,close}:{study:Study,update:(p:{page:number})=>void,close:()=>void}){
 return <aside className="study-list" id="study-panel" data-testid="study-list" data-focus-zone="painel marcações" aria-label="Marcações e comentários"><div className="study-list-head"><strong>Marcações ({study.marks.length})</strong><button className="button" aria-label="Recolher marcações" onClick={close}>×</button></div><p className="study-help">Clique em um item para localizar. Use Editar para texto livre, comentários, etiquetas e cor.</p><p role="status" className="study-feedback">{study.message}</p>{!study.marks.length&&<p>Nenhuma marcação neste PDF.</p>}{study.marks.map(m=><StudyItem key={m.id} mark={m} study={study} update={update}/>)}</aside>;
}
