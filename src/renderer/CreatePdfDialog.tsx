import React,{useEffect,useRef,useState} from 'react';
import type {BlankPdfOptions} from '../shared/contracts';

export function CreatePdfDialog({close,notice}:{close:()=>void;notice:(text:string)=>void}){
 const ref=useRef<HTMLDialogElement>(null),busyRef=useRef(false);
 const [paper,setPaper]=useState<BlankPdfOptions['paper']>('A4');
 const [orientation,setOrientation]=useState<BlankPdfOptions['orientation']>('portrait');
 const [count,setCount]=useState('1'),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const pages=Number(count),valid=/^\d+$/.test(count)&&Number.isSafeInteger(pages)&&pages>=1&&pages<=200;
 useEffect(()=>{const d=ref.current!;d.showModal();return()=>{if(d.open)d.close();};},[]);
 async function save(){
  if(!valid||busyRef.current)return;
  busyRef.current=true;setBusy(true);setMessage('');
  try{
   const r=await window.marcialReader.createBlankPdf({paper,orientation,pages});
   if(!r.ok){setMessage(r.error);return;}
   if(r.value.canceled){setMessage('Salvamento cancelado. Nenhum PDF foi criado.');return;}
   notice('Novo PDF criado: '+r.value.name+' · '+r.value.pages+' página(s). Use Abrir PDF / EPUB para ler ou anotar.');
   close();
  }catch{setMessage('Não foi possível criar o PDF.');}
  finally{busyRef.current=false;setBusy(false);}
 }
 return <dialog ref={ref} className="library-dialog create-pdf-dialog" data-testid="create-pdf-dialog" aria-labelledby="create-pdf-title" onCancel={e=>{e.preventDefault();if(!busyRef.current)close();}}>
  <header><div><h2 id="create-pdf-title">Criar novo PDF</h2><p>Páginas em branco · arquivo novo · offline</p></div><button className="button" type="button" onClick={close} disabled={busy}>Fechar</button></header>
  <form onSubmit={e=>{e.preventDefault();void save();}}>
   <div className="create-pdf-fields">
    <label>Formato do papel<select data-testid="create-paper" value={paper} disabled={busy} onChange={e=>setPaper(e.target.value as BlankPdfOptions['paper'])}><option value="A4">A4 (210 × 297 mm)</option><option value="A5">A5 (148 × 210 mm)</option><option value="Letter">Carta</option><option value="Legal">Legal (216 × 356 mm)</option></select></label>
    <label>Orientação<select data-testid="create-orientation" value={orientation} disabled={busy} onChange={e=>setOrientation(e.target.value as BlankPdfOptions['orientation'])}><option value="portrait">Retrato</option><option value="landscape">Paisagem</option></select></label>
    <label>Quantidade de páginas<input data-testid="create-pages" type="number" min={1} max={200} step={1} required value={count} disabled={busy} onChange={e=>setCount(e.target.value)}/></label>
   </div>
   <div className="create-pdf-preview" aria-label="Resumo do documento"><span className={'create-paper-preview '+orientation} aria-hidden="true"/><div><strong>{valid?pages:'—'} página(s) em branco</strong><p>{paper} · {orientation==='portrait'?'Retrato':'Paisagem'}</p></div></div>
   <p>Escolha um novo nome. Nenhum arquivo existente será alterado. O PDF ficará na pasta escolhida e poderá ser aberto normalmente.</p>
   <p role="status" data-testid="create-pdf-message">{message}</p>
   <div className="create-pdf-actions"><button className="button" type="button" onClick={close} disabled={busy}>Cancelar</button><button type="submit" className="primary" data-testid="create-pdf-save" disabled={!valid||busy}>{busy?'Salvando…':'Criar e salvar PDF'}</button></div>
  </form>
 </dialog>;
}
