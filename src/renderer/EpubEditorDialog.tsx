import React,{useEffect,useRef,useState} from 'react';
import {moveChapter} from './workflow-f1002def';
import type {EpubEditorPlan} from '../shared/contracts';
import type {EpubBook} from '../modules/epub/epub-engine';
type View={plan:EpubEditorPlan;book:EpubBook;edited:boolean;mount:(host:HTMLElement,nodes:EpubBook['chapters'][number]['nodes'])=>void};
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const normalize=(s:string)=>s.replace(/\s+/gu,' ').trim();
export function EpubEditorDialog({close}:{close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null),host=useRef<HTMLDivElement>(null),alive=useRef(true),current=useRef<View|null>(null),locked=useRef(false);
 const [draft,setDraft]=useState<EpubEditorPlan|null>(null),[view,setView]=useState<View|null>(null),[chapter,setChapter]=useState(0),[busy,setBusy]=useState(false),[canSave,setCanSave]=useState(false),[msg,setMsg]=useState('');
 useEffect(()=>{const d=ref.current!;alive.current=true;d.showModal();return()=>{alive.current=false;current.current?.book.dispose();void window.marcialReader.epubEditorCancel();if(d.open)d.close();};},[]);
 useEffect(()=>{if(view&&host.current)view.mount(host.current,view.book.chapters[chapter].nodes);},[view,chapter]);
 const [confirmClose,setConfirmClose]=useState(false),[saved,setSaved]=useState<EpubEditorPlan|null>(null);
 const dirty=!!draft&&(!view||!equal(draft,view.plan));
 const unsaved=dirty||!!view?.edited&&!equal(view.plan,saved);
 function dismiss(){if(locked.current)return;if(unsaved)setConfirmClose(true);else close();}
 function move(direction:-1|1){if(!draft||locked.current)return;const p=moveChapter(draft,chapter,direction);if(p!==draft){setDraft(p);setChapter(chapter+direction);}}
 const patch=<K extends keyof EpubEditorPlan>(k:K,v:EpubEditorPlan[K])=>setDraft(p=>p?{...p,[k]:v}:p);
 function patchChapter(k:'title'|'body',value:string){setDraft(p=>p?{...p,chapters:p.chapters.map((c,i)=>i===chapter?{...c,[k]:value}:c)}:p);}
 async function apply(plan:EpubEditorPlan|null){
  if(locked.current)return;locked.current=true;setBusy(true);setMsg('');
  let book:EpubBook|undefined;
  try{
   const r=await window.marcialReader.epubEditorPrepare(plan);
   if(!alive.current)return;
   if(!r.ok){setMsg(r.error+' Última prévia válida preservada.');return;}
   setCanSave(false);
   const engine=await import('../modules/epub/epub-engine');
   book=await engine.loadEpub(new Uint8Array(r.value.bytes),'Demonstração EPUB');
   if(!alive.current)return;
   const p=r.value.plan;
   if(book.chapters.length!==3||book.title!==p.title||book.metadata.author!==p.author||book.metadata.language!==p.language||book.metadata.publisher!==p.publisher||!equal(book.toc.map(t=>t.label),p.chapters.map(c=>c.title))||!equal(book.toc.map(t=>t.chapter),[0,1,2]))throw Error('Metadados ou sumário divergentes.');
   for(let i=0;i<3;i++){const h=document.createElement('div');engine.mountChapter(h,book.chapters[i].nodes);const atoms=Array.from(h.querySelectorAll('h1,p')).map(el=>normalize(el.textContent??''));const expected=[p.chapters[i].title,...p.chapters[i].body.split(/\n{2,}/)].map(s=>normalize(s.replace(/\n/g,'')));
    // br is represented as a newline visually; textContent omits its separator.
    if(!equal(atoms,expected))throw Error('Conteúdo da seção divergente.');
   }
   const next={plan:p,book,edited:r.value.edited,mount:engine.mountChapter};book=undefined;current.current?.book.dispose();current.current=next;setView(next);setDraft(p);if(!plan){setChapter(0);setSaved(null);}
   setCanSave(r.value.edited);setMsg(r.value.edited?'EPUB conferido e preparado. Salve uma nova cópia.':'Demonstração original carregada.');
  }catch(e){if(alive.current){setCanSave(false);setMsg('Não foi possível conferir o EPUB: '+(e instanceof Error?e.message:'falha'));void window.marcialReader.epubEditorCancel();}}
  finally{book?.dispose();locked.current=false;if(alive.current)setBusy(false);}
 }
 async function save(){
  if(locked.current||dirty||!canSave)return;locked.current=true;setBusy(true);
  try{const r=await window.marcialReader.epubEditorSave();if(alive.current){if(r.ok&&!r.value.canceled)setSaved(view!.plan);setMsg(r.ok?r.value.canceled?'Salvamento cancelado; cópia preparada preservada.':'Cópia EPUB salva: '+r.value.name:r.error);}}
  catch{if(alive.current)setMsg('Não foi possível salvar.');}finally{locked.current=false;if(alive.current)setBusy(false);}
 }
 return <dialog ref={ref} className="library-dialog editor-lab-visual epub-editor-dialog" data-testid="epub-editor-dialog" aria-labelledby="epub-editor-heading" onCancel={e=>{e.preventDefault();dismiss();}}>
  <header><div><h2 id="epub-editor-heading">Editor EPUB · laboratório</h2><p>F5-05 · EPUB 3 refluível · Offline</p></div><button className="button" data-testid="epub-editor-close" disabled={busy} onClick={dismiss}>Fechar</button></header>
  {confirmClose&&<div role="group" aria-label="Alterações pendentes" data-testid="epub-editor-pending"><p>Há alterações não salvas. Descartar e fechar?</p><button className="button" data-testid="epub-editor-keep" onClick={()=>setConfirmClose(false)}>Continuar edição</button> <button className="button" data-testid="epub-editor-discard-close" disabled={busy} onClick={close}>Descartar e fechar</button></div>}
  <p className="editor-lab-warning">Livro sintético de três capítulos, sem DRM. Edita texto simples e metadados; não edita livros pessoais, HTML livre ou imagens. A cópia EPUB é reaberta pelo leitor antes do salvamento.</p>
  <div className="editor-lab-controls">
   <button className="button" data-testid="epub-editor-preview" disabled={busy} onClick={()=>void apply(null)}>Abrir demonstração / restaurar</button>
   <button className="button primary" data-testid="epub-editor-apply" disabled={busy||!draft||!dirty} onClick={()=>draft&&void apply(draft)}>Aplicar alterações</button>
   <button className="button" data-testid="epub-editor-discard" disabled={busy||!view||!dirty} onClick={()=>view&&setDraft(view.plan)}>Descartar ajustes</button>
   <button className="button" data-testid="epub-editor-save" disabled={busy||dirty||!canSave} onClick={()=>void save()}>Salvar EPUB como</button>
  </div>
  <p role="status" data-testid="epub-editor-draft-state">{unsaved?'Alterações pendentes':'Sem alterações pendentes'}</p>
  <p role="status" data-testid="epub-editor-status">{busy?'Preparando e conferindo EPUB…':msg}</p>
  {draft&&view&&<div className="structure-grid">
   <section aria-label="Prévia do livro">
    <h3 data-testid="epub-editor-preview-title">{view.plan.title}</h3><p>{view.plan.author} · {view.plan.language}</p>
    <div className="editor-lab-pages">{view.book.toc.map(t=><button key={t.chapter} className="button" data-testid={'epub-editor-chapter-'+t.chapter} disabled={busy||chapter===t.chapter} onClick={()=>setChapter(t.chapter)}>{t.label}</button>)}</div>
    <div className="epub-editor-paper" ref={host} data-testid="epub-editor-content"/>
   </section>
   <section className="editor-lab-properties" aria-label="Edição EPUB">
    <fieldset disabled={busy}><legend>Metadados</legend>{([{k:'title',label:'Título'},{k:'author',label:'Autor'},{k:'publisher',label:'Editora'}] as const).map(f=><label key={f.k}>{f.label}<input maxLength={150} data-testid={'epub-editor-'+f.k} value={draft[f.k]} onChange={e=>patch(f.k,e.target.value)}/></label>)}
     <label>Idioma<select data-testid="epub-editor-language" value={draft.language} onChange={e=>patch('language',e.target.value)}>{['pt-BR','pt','en','es','fr','it','de'].map(v=><option key={v}>{v}</option>)}</select></label>
     <label>Descrição<textarea maxLength={1000} rows={3} data-testid="epub-editor-description" value={draft.description} onChange={e=>patch('description',e.target.value)}/></label>
    </fieldset>
    <fieldset disabled={busy}><legend>Capítulo {chapter+1}/3 — rascunho</legend>
     <p>Ordem proposta: <span data-testid="epub-editor-order">{draft.chapters.map(c=>c.title).join(' → ')}</span>. A prévia só muda após aplicar.</p>
     <button className="button" data-testid="epub-editor-move-up" disabled={chapter===0} onClick={()=>move(-1)}>Mover antes</button> <button className="button" data-testid="epub-editor-move-down" disabled={chapter===2} onClick={()=>move(1)}>Mover depois</button>
     <label>Título do capítulo<input data-testid="epub-editor-chapter-title" maxLength={120} value={draft.chapters[chapter].title} onChange={e=>patchChapter('title',e.target.value)}/></label>
     <label>Texto (parágrafos separados por linhas em branco)<textarea rows={9} maxLength={8000} data-testid="epub-editor-body" value={draft.chapters[chapter].body} onChange={e=>patchChapter('body',e.target.value)}/></label>
    </fieldset>
   </section>
  </div>}
 </dialog>;
}
