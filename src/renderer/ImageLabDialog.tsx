import React,{useEffect,useRef,useState} from 'react';
import type {EditorImage,EditorLabView,EditorLabJob} from '../shared/contracts';
import {startHistory,record,undo,redo} from './editor-history';
import type {History} from './editor-history';

const INITIAL:EditorImage[]=[{id:1,asset:'azul',x:60,y:500,width:180,height:108}];
const same=(a:EditorImage[],b:EditorImage[])=>JSON.stringify(a)===JSON.stringify(b);
export function ImageLabDialog({close,switchMode}:{close:()=>void;switchMode:()=>void}){
 const ref=useRef<HTMLDialogElement>(null),alive=useRef(true),lock=useRef(false),seq=useRef(0);
 const [view,setView]=useState<EditorLabView|null>(null),[history,setHistory]=useState(()=>startHistory(INITIAL)),[draft,setDraft]=useState<EditorImage|null>(null),[page,setPage]=useState(0),[busy,setBusy]=useState(false),[saving,setSaving]=useState(false),[msg,setMsg]=useState('');
 useEffect(()=>{alive.current=true;const d=ref.current!;d.showModal();return()=>{alive.current=false;void window.marcialReader.editorLabCancel();if(d.open)d.close();};},[]);
 const images=view?.images??[],selected=images.find(o=>o.id===draft?.id),dirty=!!draft&&(!selected||!same([draft],[selected])),disabled=busy||saving;
 const valid=!!draft&&[draft.x,draft.y,draft.width,draft.height].every(Number.isFinite)&&draft.x>=0&&draft.y>=0&&draft.width>=24&&draft.width<=300&&draft.height>=24&&draft.height<=300&&draft.x+draft.width<=595&&draft.y+draft.height<=842;
 function select(id:number){if(lock.current)return;const o=images.find(x=>x.id===id);if(o){setDraft({...o});setMsg('Imagem '+id+' selecionada.');}}
 async function run(plan:EditorImage[],id:number|null,reset=false,next?:History<EditorImage[]>){
  if(lock.current)return;
  lock.current=true;const current=++seq.current;setBusy(true);setMsg('');
  const job:EditorLabJob=same(plan,INITIAL)?{version:1,operation:'image-inspect'}:{version:1,operation:'image-edit',images:plan};
  try{
   const r=await window.marcialReader.editorLabRun(job);
   if(!alive.current||current!==seq.current)return;
   if(!r.ok){setMsg(r.error+' Última prévia válida preservada.');return;}
   if(!r.value.images){setMsg('Resposta inválida do editor de imagens.');return;}
   setView(r.value);setPage(0);setHistory(reset?startHistory(plan):next??record(history,plan));
   setDraft(r.value.images.find(o=>o.id===id)??null);
   setMsg(r.value.edited?'Edição aplicada no PDF. Textos e segunda página conferidos.':'Demonstração de imagens carregada.');
  }catch{if(alive.current&&current===seq.current)setMsg('Motor indisponível.');}
  finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 function apply(){if(!draft||!valid||!dirty)return;const plan=[...images.filter(o=>o.id!==draft.id),{...draft}].sort((a,b)=>a.id-b.id);void run(plan,draft.id);}
 function add(){
  if(lock.current||images.length>=3)return;
  const id=[1,2,3].find(i=>!images.some(o=>o.id===i))!;
  // Choose a free, safe initial position; final geometry is checked by worker.
  const placement=[{x:330,y:500},{x:60,y:260},{x:330,y:260},{x:60,y:500}].find(p=>!images.some(o=>p.x<o.x+o.width&&p.x+180>o.x&&p.y<o.y+o.height&&p.y+108>o.y));
  setDraft({id,asset:'verde',...(placement??{x:330,y:500}),width:180,height:108});setMsg('Configure e aplique para inserir a imagem.');
 }
 function step(dir:'undo'|'redo'){const h=dir==='undo'?undo(history):redo(history);if(h!==history)void run(h.current,null,false,h);}
 async function cancel(){++seq.current;setView(null);setDraft(null);setHistory(startHistory(INITIAL));setMsg('Operação cancelada.');await window.marcialReader.editorLabCancel();}
 async function save(){
  if(lock.current||!view?.edited||dirty)return;
  lock.current=true;setSaving(true);
  try{const r=await window.marcialReader.editorLabSave();if(alive.current)setMsg(r.ok?(r.value.canceled?'Salvamento cancelado; edição continua preparada.':'Cópia editada salva: '+r.value.name):r.error);}
  catch{if(alive.current)setMsg('Não foi possível salvar a cópia.');}
  finally{lock.current=false;if(alive.current)setSaving(false);}
 }
 return <dialog ref={ref} className="library-dialog editor-lab-dialog editor-lab-visual" data-testid="editor-lab-dialog" aria-labelledby="editor-image-title" onCancel={e=>{e.preventDefault();if(!saving)close();}}>
 <header><div><h2 id="editor-image-title">Editor real de PDF · imagens</h2><p>F5-03 · Imagens sintéticas e histórico · Offline</p></div><button className="button" data-testid="editor-lab-close" disabled={saving} onClick={close}>Fechar</button></header>
 <p className="editor-lab-warning">Apenas o PDF sintético fornecido com o programa. Imagens azul e verde pré-aprovadas; nenhuma imagem ou PDF pessoal é enviado ao motor. Página 2 protegida.</p>
 <div className="editor-lab-controls">
 <button className="button" data-testid="editor-lab-mode-text" disabled={disabled||!!view?.edited} onClick={switchMode} title="Restaure antes de trocar de laboratório">Laboratório de textos</button>
 <button className="button" data-testid="editor-image-preview" disabled={disabled} onClick={()=>void run(INITIAL,null,true)}>Abrir demonstração / restaurar</button>
 <button className="button" data-testid="editor-image-undo" disabled={disabled||!history.past.length} onClick={()=>step('undo')}>Desfazer</button>
 <button className="button" data-testid="editor-image-redo" disabled={disabled||!history.future.length} onClick={()=>step('redo')}>Refazer</button>
 <button className="button" data-testid="editor-image-save" disabled={disabled||!view?.edited||dirty} onClick={()=>void save()}>Salvar cópia como</button>
 {busy&&<button className="button" onClick={()=>void cancel()}>Cancelar operação</button>}
 <span>{images.length} imagem(ns)</span></div>
 <p role="status" data-testid="editor-image-status">{busy?'Processando…':saving?'Salvando…':msg}</p>
 {view&&<div className="editor-lab-layout"><section className="editor-lab-preview" aria-label="Prévia PDF">
 <div className="editor-lab-pages"><button className="button" data-testid="editor-image-page1" disabled={disabled||page===0} onClick={()=>setPage(0)}>Página 1</button><button className="button" data-testid="editor-image-page2" disabled={disabled||page===1} onClick={()=>setPage(1)}>Página 2</button><strong>{page+1}/2 · {view.edited?'Editado':'Original'}</strong></div>
 <div className="editor-lab-paper"><img data-testid="editor-image-render" src={view.previews[page]} alt={'Prévia da página '+(page+1)}/>
 {page===0&&<svg className="editor-lab-object-layer" viewBox="0 0 595 842" preserveAspectRatio="none" aria-label="Imagens selecionáveis">{images.map(o=><rect key={o.id} data-testid={'editor-image-object-'+o.id} className={draft?.id===o.id?'editor-lab-object selected':'editor-lab-object'} x={o.x} y={842-o.y-o.height} width={o.width} height={o.height} tabIndex={disabled?-1:0} role="button" aria-label={'Selecionar imagem '+o.asset+' '+o.id} onClick={()=>select(o.id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(o.id);}}}/>)}</svg>}</div>
 <p>Textos preservados · Segunda página preservada</p></section>
 <section className="editor-lab-properties" aria-label="Propriedades da imagem"><h3>Propriedades da imagem</h3>
 {page===0?<><button className="button" data-testid="editor-image-add" disabled={disabled||images.length>=3} onClick={add}>Inserir imagem</button>
 <label>Selecionar imagem<select data-testid="editor-image-selection" disabled={disabled} value={draft?.id??''} onChange={e=>select(Number(e.target.value))}><option value="" disabled>Selecione na página</option>{images.map(o=><option key={o.id} value={o.id}>Imagem {o.id} · {o.asset}</option>)}{draft&&!selected&&<option value={draft.id}>Nova imagem {draft.id}</option>}</select></label>
 {draft&&<><label>Imagem de demonstração<select data-testid="editor-image-asset" disabled={disabled} value={draft.asset} onChange={e=>setDraft({...draft,asset:e.target.value as EditorImage['asset']})}><option value="azul">Azul</option><option value="verde">Verde</option></select></label>
 {([{k:'x',label:'X (pt, desde a esquerda)',max:595},{k:'y',label:'Y (pt, desde a base)',max:842},{k:'width',label:'Largura (pt)',max:300},{k:'height',label:'Altura (pt)',max:300}] as const).map(({k,label,max})=><label key={k}>{label}<input data-testid={'editor-image-'+k} disabled={disabled} type="number" min={k==='width'||k==='height'?24:0} max={max} step={1} value={Number.isFinite(draft[k])?draft[k]:''} onChange={e=>setDraft({...draft,[k]:e.target.valueAsNumber})}/></label>)}
 <button className="button primary" data-testid="editor-image-apply" disabled={disabled||!valid||!dirty} onClick={apply}>Aplicar edição</button>
 <button className="button" data-testid="editor-image-delete" disabled={disabled||!selected} onClick={()=>void run(images.filter(o=>o.id!==draft.id),null)}>Excluir imagem selecionada</button>
 <button className="button" data-testid="editor-image-discard" disabled={disabled||!dirty} onClick={()=>setDraft(selected?{...selected}:null)}>Descartar ajustes</button></>}
 <p>Até três imagens. Alterar ativo substitui a imagem; editar X, Y e dimensões modifica posição e tamanho. Colisões são rejeitadas. Restaure a demonstração antes de trocar de laboratório.</p></>:<p>Página 2 de controle: edição bloqueada.</p>}</section></div>}
 </dialog>;
}
