import React,{useEffect,useRef,useState} from 'react';
import {startHistory,record,undo,redo} from './editor-history';
import type {History} from './editor-history';
import {ImageLabDialog} from './ImageLabDialog';
import type {EditorLabJob,EditorLabView,EditorTextEdit,EditorTextObject} from '../shared/contracts';

const FONTS=['Helvetica','Helvetica-Bold','Helvetica-Oblique','Helvetica-BoldOblique','Times-Roman','Times-Bold','Times-Italic','Times-BoldItalic','Courier','Courier-Bold','Courier-Oblique','Courier-BoldOblique'];
const editOf=({id,text,font,size,color,dx,dy}:EditorTextObject):EditorTextEdit=>({id,text,font,size,color,dx,dy});
const equal=(a:EditorTextEdit,b:EditorTextEdit)=>Object.keys(a).every(k=>a[k as keyof EditorTextEdit]===b[k as keyof EditorTextEdit]);
export function EditorLabDialog({close}:{close:()=>void}){
 const [mode,setMode]=useState<'text'|'image'>('text');
 return mode==='text'?<TextLabDialog close={close} switchMode={()=>setMode('image')}/>:<ImageLabDialog close={close} switchMode={()=>setMode('text')}/>;
}
function TextLabDialog({close,switchMode}:{close:()=>void;switchMode:()=>void}){
 const ref=useRef<HTMLDialogElement>(null),alive=useRef(true),busyRef=useRef(false),seq=useRef(0);
 const [view,setView]=useState<EditorLabView|null>(null),[original,setOriginal]=useState<EditorTextObject[]>([]),[plan,setPlan]=useState<EditorTextEdit[]>([]),[draft,setDraft]=useState<EditorTextEdit|null>(null),[page,setPage]=useState(0),[busy,setBusy]=useState(false),[saving,setSaving]=useState(false),[msg,setMsg]=useState('');
 useEffect(()=>{alive.current=true;const d=ref.current!;d.showModal();return()=>{alive.current=false;void window.marcialReader.editorLabCancel();if(d.open)d.close();};},[]);
 const [confirmClose,setConfirmClose]=useState(false),[savedPlan,setSavedPlan]=useState<EditorTextEdit[]>([]);
 const [history,setHistory]=useState(()=>startHistory<EditorTextEdit[]>([]));
 const selected=view?.objects?.find(o=>o.id===draft?.id);
 const dirty=!!(draft&&selected&&!equal(draft,editOf(selected)));
 const unsaved=dirty||!!view?.edited&&JSON.stringify(plan)!==JSON.stringify(savedPlan);
 function dismiss(){if(busyRef.current)return;if(unsaved)setConfirmClose(true);else close();}
 const valid=!!(draft&&draft.text.trim()&&draft.text.length<=80&&FONTS.includes(draft.font)&&Number.isFinite(draft.size)&&draft.size>=6&&draft.size<=48&&Number.isFinite(draft.dx)&&Math.abs(draft.dx)<=200&&Number.isFinite(draft.dy)&&Math.abs(draft.dy)<=200);
 function selectObject(id:number){
  if(busyRef.current)return;
  if(dirty){if(draft?.id!==id)setMsg('Aplique ou descarte os ajustes antes de selecionar outro objeto.');return;}
  const o=view?.objects?.find(x=>x.id===id);if(o){setDraft(editOf(o));setMsg('Objeto '+id+' selecionado. Ajuste as propriedades e aplique.');}
 }
 async function run(job:EditorLabJob,changes:EditorTextEdit[],selectId:number|null,resetOriginal=false,nextHistory?:History<EditorTextEdit[]>){
  if(busyRef.current)return;
  busyRef.current=true;const current=++seq.current;setBusy(true);setMsg('');
  try{const r=await window.marcialReader.editorLabRun(job);
   if(!alive.current||current!==seq.current)return;
   if(!r.ok){setMsg(r.error+' Última prévia válida preservada.');return;}
   if(!r.value.objects){setMsg('Resposta sem objetos de texto.');return;}
   setView(r.value);setPage(0);setPlan(changes);
   if(resetOriginal){setOriginal(r.value.objects);setSavedPlan([]);}
   setHistory(resetOriginal?startHistory(changes):nextHistory??record(history,changes));
   const o=r.value.objects.find(x=>x.id===selectId);
   setDraft(o?editOf(o):null);
   setMsg(r.value.edited?'Edição aplicada no PDF. Segunda página e original conferidos.':'Documento de demonstração carregado. Selecione um texto na página.');
  }catch{if(alive.current&&current===seq.current)setMsg('Motor indisponível. Confira a preparação do runtime.');}
  finally{busyRef.current=false;if(alive.current)setBusy(false);}
 }
 function apply(){
  if(!draft||!dirty||!valid)return;
  const old=original.find(o=>o.id===draft.id);if(!old)return;
  const changes=plan.filter(e=>e.id!==draft.id);
  if(!equal(draft,editOf(old)))changes.push({...draft});
  changes.sort((a,b)=>a.id-b.id);
  void run(changes.length?{version:1,operation:'format',edits:changes}:{version:1,operation:'inspect'},changes,draft.id);
 }
 function step(direction:'undo'|'redo'){
  if(dirty){setMsg('Aplique ou descarte os ajustes não aplicados.');return;}
  const h=direction==='undo'?undo(history):redo(history);
  if(h===history)return;
  const changes=h.current;
  void run(changes.length?{version:1,operation:'format',edits:changes}:{version:1,operation:'inspect'},changes,draft?.id??null,false,h);
 }
 async function cancel(){
  ++seq.current;setView(null);setDraft(null);setPlan([]);setOriginal([]);setHistory(startHistory([]));setMsg('Operação cancelada. Nenhuma cópia foi salva.');
  await window.marcialReader.editorLabCancel();
 }
 async function save(){
  if(busyRef.current||!view?.edited||dirty)return;
  busyRef.current=true;setSaving(true);
  try{const r=await window.marcialReader.editorLabSave();if(!alive.current)return;if(r.ok&&!r.value.canceled)setSavedPlan(plan);setMsg(r.ok?(r.value.canceled?'Salvamento cancelado; edição continua preparada.':'Cópia editada salva: '+r.value.name):r.error);}
  catch{if(alive.current)setMsg('Não foi possível salvar a cópia.');}
  finally{busyRef.current=false;if(alive.current)setSaving(false);}
 }
 const disabled=busy||saving;
 return <dialog ref={ref} className="library-dialog editor-lab-dialog editor-lab-visual" data-testid="editor-lab-dialog" aria-labelledby="editor-lab-title" onCancel={e=>{e.preventDefault();dismiss();}}>
 <header><div><h2 id="editor-lab-title">Editor real de PDF · laboratório</h2><p>F5-03 · Seleção visual e formatação · Offline</p></div><button className="button" onClick={dismiss} disabled={disabled} data-testid="editor-lab-close">Fechar</button></header>
 {confirmClose&&<div role="group" aria-label="Alterações pendentes" data-testid="editor-lab-pending"><p>Há alterações não salvas. Descartar e fechar?</p><button className="button" data-testid="editor-lab-keep" onClick={()=>setConfirmClose(false)}>Continuar edição</button> <button className="button" data-testid="editor-lab-discard-close" disabled={disabled} onClick={close}>Descartar e fechar</button></div>}
 <p className="editor-lab-warning">Apenas o PDF sintético fornecido com o programa. Não utiliza o PDF da aba atual. Quatro objetos da página 1 são editáveis; página 2 e objetos gráficos permanecem protegidos.</p>
 <div className="editor-lab-controls">
 <button className="button" data-testid="editor-lab-mode-image" disabled={disabled||!!view?.edited||dirty} onClick={switchMode} title="Restaure antes de trocar de laboratório">Laboratório de imagens</button>
 <button className="button" data-testid="editor-lab-preview" disabled={disabled} onClick={()=>void run({version:1,operation:'inspect'},[],null,true)}>Abrir demonstração / restaurar</button>
 <button className="button" data-testid="editor-lab-save" disabled={disabled||!view?.edited||dirty} onClick={()=>void save()}>Salvar cópia como</button>
 {busy&&<button className="button" data-testid="editor-lab-cancel" onClick={()=>void cancel()}>Cancelar operação</button>}
 <button className="button" data-testid="editor-lab-undo" disabled={disabled||dirty||!history.past.length} onClick={()=>step('undo')}>Desfazer</button>
 <button className="button" data-testid="editor-lab-redo" disabled={disabled||dirty||!history.future.length} onClick={()=>step('redo')}>Refazer</button>
 <span>{plan.length} objeto(s) alterado(s)</span><span role="status" data-testid="editor-lab-draft-state">{unsaved?'Alterações pendentes':'Sem alterações pendentes'}</span>
 </div>
 <p role="status" data-testid="editor-lab-status">{busy?'Processando…':saving?'Salvando…':msg}</p>
 {view&&<div className="editor-lab-layout">
 <section className="editor-lab-preview" aria-label="Prévia PDF"><div className="editor-lab-pages"><button className="button" onClick={()=>setPage(0)} disabled={page===0||disabled} data-testid="editor-lab-page1">Página 1</button><button className="button" onClick={()=>setPage(1)} disabled={page===1||disabled} data-testid="editor-lab-page2">Página 2</button><strong>{page+1}/2 · {view.edited?'Editado':'Original'}</strong></div>
 <div className="editor-lab-paper"><img data-testid="editor-lab-image" src={view.previews[page]} alt={'Prévia da página '+(page+1)+' do PDF '+(view.edited?'editado':'original')}/>
 {page===0&&<svg className="editor-lab-object-layer" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-label="Objetos editáveis">{view.objects?.map(o=><rect key={o.id} data-testid={'editor-lab-object-'+o.id} className={draft?.id===o.id?'editor-lab-object selected':'editor-lab-object'} x={o.rect[0]*1000} y={o.rect[1]*1000} width={o.rect[2]*1000} height={o.rect[3]*1000} role="button" aria-label={'Selecionar '+o.text} tabIndex={disabled?-1:0} onClick={()=>selectObject(o.id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectObject(o.id);}}}/>)}</svg>}
 </div><p>Original preservado · Segunda página preservada</p></section>
 <section className="editor-lab-properties" aria-label="Propriedades do texto">
 <h3>Propriedades do texto</h3>
 {page===0?<><label>Objeto editável<select data-testid="editor-lab-selection" value={draft?.id??''} disabled={disabled} onChange={e=>selectObject(Number(e.target.value))}><option value="" disabled>Selecione na página</option>{view.objects?.map(o=><option key={o.id} value={o.id}>{o.text}</option>)}</select></label>
 {draft&&<>
 <label>Conteúdo (uma linha)<textarea data-testid="editor-lab-text" value={draft.text} maxLength={80} rows={3} disabled={disabled} onChange={e=>setDraft({...draft,text:e.target.value})}/></label>
 <label>Fonte<select data-testid="editor-lab-font" value={draft.font} disabled={disabled} onChange={e=>setDraft({...draft,font:e.target.value})}>{FONTS.map(f=><option key={f}>{f}</option>)}</select></label>
 <label>Tamanho (pt)<input data-testid="editor-lab-size" type="number" min={6} max={48} step={1} value={Number.isFinite(draft.size)?draft.size:''} disabled={disabled} onChange={e=>setDraft({...draft,size:e.target.valueAsNumber})}/></label>
 <label>Cor<input data-testid="editor-lab-color" type="color" value={draft.color} disabled={disabled} onChange={e=>setDraft({...draft,color:e.target.value})}/></label>
 <label>Horizontal (pt, + direita)<input data-testid="editor-lab-dx" type="number" min={-200} max={200} step={1} value={Number.isFinite(draft.dx)?draft.dx:''} disabled={disabled} onChange={e=>setDraft({...draft,dx:e.target.valueAsNumber})}/></label>
 <label>Vertical (pt, + cima)<input data-testid="editor-lab-dy" type="number" min={-200} max={200} step={1} value={Number.isFinite(draft.dy)?draft.dy:''} disabled={disabled} onChange={e=>setDraft({...draft,dy:e.target.valueAsNumber})}/></label>
 <button className="button primary" data-testid="editor-lab-replace" disabled={disabled||!dirty||!valid} onClick={apply}>Aplicar edição</button>
 <button className="button" disabled={disabled||!dirty} onClick={()=>selected&&setDraft(editOf(selected))}>Descartar ajustes não aplicados</button>
 </>}
 <p>Selecione um contorno na página 1 ou use a lista. Alterações são acumuladas após aplicar. A posição é relativa ao original. Colisões e textos fora da página são rejeitados.</p></>:<p>A página 2 é de controle e não pode ser editada. Volte à página 1 para selecionar objetos.</p>}
 </section></div>}
 </dialog>;
}
