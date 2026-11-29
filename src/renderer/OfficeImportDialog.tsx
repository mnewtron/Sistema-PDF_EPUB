import React,{useEffect,useRef,useState} from 'react';
import type {OfficeSource,OfficeSection} from '../shared/contracts';
import {extractOffice} from './office-import';
export function OfficeImportDialog({close,notice}:{close:()=>void;notice:(s:string)=>void}){
 const ref=useRef<HTMLDialogElement>(null),busyRef=useRef(false);
 const [source,setSource]=useState<OfficeSource|null>(null),[sections,setSections]=useState<OfficeSection[]>([]),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const clear=()=>{setSource(null);setSections([]);void window.marcialReader.officeClear();};
 function dismiss(){if(!busyRef.current){void window.marcialReader.officeClear();close();}}
 const dismissal=useRef(dismiss);dismissal.current=dismiss;
 useEffect(()=>{
  const d=ref.current!;d.showModal();
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!e.isComposing){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)dismissal.current();return;}if(e.key==='F7'||e.key==='F8'||e.ctrlKey&&['o','f','p','s'].includes(e.key.toLowerCase())){e.preventDefault();e.stopImmediatePropagation();}};
  window.addEventListener('keydown',key,true);
  return()=>{window.removeEventListener('keydown',key,true);if(d.open)d.close();void window.marcialReader.officeClear();};
 },[]);
 async function choose(){
  if(busyRef.current)return;busyRef.current=true;setBusy(true);setMessage('Selecionando e lendo documento…');
  try{const r=await window.marcialReader.officeChoose();if(!r.ok)throw Error(r.error);
   if(!r.value){setMessage('Seleção cancelada.');return;}
   const parsed=extractOffice(r.value);
   setSource(r.value);setSections(parsed);setMessage('Documento preparado. Confira a prévia de texto.');
  }catch(e){clear();setMessage((e as Error).message||'Falha ao ler documento.');}
  finally{busyRef.current=false;setBusy(false);}
 }
 async function save(){
  if(!source||!sections.length||busyRef.current)return;busyRef.current=true;setBusy(true);setMessage('Preparando PDF…');
  try{const r=await window.marcialReader.officeImport(sections);if(!r.ok)throw Error(r.error);
   if(r.value.canceled){setMessage('Salvamento cancelado.');return;}setMessage('Salvo: '+r.value.name+' · original preservado.');notice('PDF criado: '+r.value.name);
  }catch(e){setMessage((e as Error).message||'Falha ao salvar PDF.');}finally{busyRef.current=false;setBusy(false);}
 }
 return <dialog className="print-dialog convert-dialog" ref={ref} data-testid="office-dialog" aria-labelledby="office-title" onCancel={e=>{e.preventDefault();dismiss();}}>
  <div className="print-head"><div><h2 id="office-title">Office / HTML / EPUB para PDF</h2><small>Conversão estrutural · local e offline</small></div><button className="button" data-testid="office-close" disabled={busy} onClick={dismiss} aria-label="Fechar">×</button></div>
  <div className="convert-settings">
   <p>Importe DOCX, XLSX, PPTX, HTML/HTM ou EPUB sem DRM em UTF-8. O MarcialReader recria o conteúdo textual em PDF pesquisável. Não executa macros, scripts, fórmulas ou recursos externos.</p>
   <div><button className="primary" data-testid="office-choose" disabled={busy} onClick={()=>void choose()}>Selecionar documento</button></div>
   {source&&<><strong data-testid="office-source">{source.name} · {sections.length} seção(ões)</strong><div className="office-preview" data-testid="office-preview" aria-label="Prévia textual">{sections.map((s,i)=><div key={i}><strong>{s.title}</strong><pre>{s.lines.join('\n')}</pre></div>)}</div></>}
   <small data-testid="office-limitations">Limitações: não replica fontes, imagens, gráficos, estilos, cabeçalhos ou paginação originais. Planilhas mostram valores armazenados com coordenadas das células; não calculam fórmulas. Slides e capítulos EPUB são organizados em seções de texto; EPUB não mantém imagens, links e estilos. Limites: 25 MiB de arquivo, até 200 seções/4.000 linhas/512 KiB de texto. Arquivos protegidos e formatos antigos/ativos não suportados.</small>
  </div>
  <div className="print-foot"><div role="status" data-testid="office-status">{message||'Selecione um arquivo local. Salve fora da pasta do projeto.'}</div><div><button className="button" disabled={busy} onClick={dismiss}>Fechar</button><button className="primary" data-testid="office-save" disabled={!source||!sections.length||busy} onClick={()=>void save()}>{busy?'Aguarde…':'Salvar PDF como'}</button></div></div>
 </dialog>;
}
