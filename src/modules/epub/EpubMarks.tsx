import React,{useState} from 'react';
import type {EpubMark,EpubMarkColor,EpubMarkEdit,EpubMarkType} from '../../shared/contracts';
import {EPUB_COLORS,EPUB_TYPES} from './epub-marks';
export function EpubMarkTools({color,setColor,add,busy,message}:{color:EpubMarkColor;setColor:(c:EpubMarkColor)=>void;add:(t:EpubMarkType)=>void;busy:boolean;message:string}){
 return <div className="epub-mark-tools" data-focus-zone="anotações EPUB" role="group" aria-label="Ferramentas de marcação EPUB">
  <strong>Anotar EPUB</strong>
  {Object.entries(EPUB_TYPES).map(([type,label])=><button key={type} className="button" data-testid={'epub-mark-'+type} disabled={busy} onMouseDown={e=>e.preventDefault()} onClick={()=>add(type as EpubMarkType)}>{label}</button>)}
  <label>Cor <select data-testid="epub-mark-color" aria-label="Cor da marcação EPUB" value={color} onChange={e=>setColor(e.target.value as EpubMarkColor)}>{Object.entries(EPUB_COLORS).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
  <span className="epub-mark-message" role="status" data-testid="epub-mark-status">{message}</span>
 </div>;
}
export function EpubMarkList({marks,busy,close,go,edit,remove,chapterTitle}:{marks:EpubMark[];busy:boolean;close:()=>void;go:(m:EpubMark)=>void;edit:(id:string,data:EpubMarkEdit)=>Promise<boolean>;remove:(id:string)=>Promise<boolean>;chapterTitle:(chapter:number)=>string}){
 const [editing,setEditing]=useState<string|null>(null),[draft,setDraft]=useState<EpubMarkEdit>({note:'',tag:'',color:'yellow'}),[confirm,setConfirm]=useState<string|null>(null),[filter,setFilter]=useState('');
 const query=filter.trim().toLocaleLowerCase('pt-BR');
 const shown=marks.filter(m=>!query||[m.quote,m.note,m.tag,chapterTitle(m.anchor.chapter)].some(v=>v.toLocaleLowerCase('pt-BR').includes(query)));
 return <aside className="epub-mark-list" data-testid="epub-mark-list" data-focus-zone="lista de marcações EPUB" aria-label="Marcações deste livro">
  <div className="epub-mark-heading"><strong>Marcações ({marks.length})</strong><button className="button" aria-label="Fechar marcações EPUB" onClick={close}>×</button></div>
  <label>Filtrar <input data-testid="epub-mark-filter" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Trecho, comentário ou etiqueta" maxLength={120}/></label>
  {shown.length===0&&<p>{marks.length?'Sem resultados.':'Selecione texto no livro e clique em uma ferramenta.'}</p>}
  {shown.map(m=><article className="epub-mark-card" key={m.id} data-testid="epub-mark-item">
   <span className={'epub-mark-label '+m.color}>{EPUB_TYPES[m.type]} · {EPUB_COLORS[m.color]}</span>
   <small>{chapterTitle(m.anchor.chapter)}</small>
   <button className="epub-mark-quote" data-testid="epub-mark-go" title="Ir ao trecho no livro" onClick={()=>go(m)}>{m.quote}</button>
   {editing===m.id?<form onSubmit={async e=>{e.preventDefault();if(await edit(m.id,draft))setEditing(null);}}>
    <label>Comentário<textarea data-testid="epub-mark-note" value={draft.note} maxLength={4000} rows={3} onChange={e=>setDraft({...draft,note:e.target.value})}/></label>
    <label>Etiqueta<input data-testid="epub-mark-tag" value={draft.tag} maxLength={120} onChange={e=>setDraft({...draft,tag:e.target.value})}/></label>
    <label>Cor<select data-testid="epub-mark-edit-color" value={draft.color} onChange={e=>setDraft({...draft,color:e.target.value as EpubMarkColor})}>{Object.entries(EPUB_COLORS).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
    <div className="epub-mark-actions"><button className="button" data-testid="epub-mark-save" disabled={busy}>Salvar</button><button className="button" type="button" disabled={busy} onClick={()=>setEditing(null)}>Cancelar</button></div>
   </form>:<>
    {m.note&&<p className="epub-mark-note" data-testid="epub-mark-saved-note">{m.note}</p>}
    {m.tag&&<small data-testid="epub-mark-saved-tag">#{m.tag}</small>}
    <div className="epub-mark-actions"><button className="button" data-testid="epub-mark-edit" disabled={busy} onClick={()=>{setConfirm(null);setEditing(m.id);setDraft({note:m.note,tag:m.tag,color:m.color});}}>Editar / comentar</button>
    <button className="button" data-testid="epub-mark-remove" disabled={busy} onClick={()=>setConfirm(m.id)}>Excluir</button></div>
    {confirm===m.id&&<div className="epub-mark-actions" role="group" aria-label="Confirmar exclusão"><span>Excluir esta marcação local?</span><button className="button" data-testid="epub-mark-confirm" disabled={busy} onClick={async()=>{if(await remove(m.id))setConfirm(null);}}>Confirmar</button><button className="button" onClick={()=>setConfirm(null)}>Cancelar</button></div>}
   </>}
  </article>)}
 </aside>;
}
