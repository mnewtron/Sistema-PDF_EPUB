import React,{useEffect,useRef,useState} from 'react';
import type {PDFDocumentProxy} from 'pdfjs-dist';
import type {StoredMark} from '../../shared/contracts';
import {MAX_PRINT_BYTES,MAX_PRINT_PAGES,MAX_PRINT_PIXELS,paperSize,printPages,type Paper,type Orientation,type PrintScope} from './print-model';
import {capturePrintPage,checkPrintQuality} from './print-render';
export function PrintDialog({doc,id,title,current,close,notice}:{doc:PDFDocumentProxy;id:string;title:string;current:number;close:()=>void;notice:(s:string)=>void}){
 const dialog=useRef<HTMLDialogElement>(null),operation=useRef<AbortController|null>(null),busyRef=useRef(false);
 const [scope,setScope]=useState<PrintScope>(doc.numPages<=MAX_PRINT_PAGES?'all':'current'),[range,setRange]=useState(String(current)),[paper,setPaper]=useState<Paper>('A4'),[orientation,setOrientation]=useState<Orientation>('portrait'),[include,setInclude]=useState(false);
 const [quality,setQuality]=useState<'normal'|'low'|'blocked'|null>(null),[error,setError]=useState(''),[phase,setPhase]=useState<'idle'|'preparing'|'native'>('idle'),[progress,setProgress]=useState(''),[preview,setPreview]=useState(''),[previewStatus,setPreviewStatus]=useState(''),[index,setIndex]=useState(0);
 let pages:number[]=[],rangeError='';try{pages=printPages(scope,doc.numPages,current,range);}catch(e){rangeError=(e as Error).message;}
 const signature=pages.join(','),at=Math.min(index,Math.max(0,pages.length-1)),page=pages[at],busy=phase!=='idle';
 const [w,h]=paperSize(paper,orientation);
 function dismiss(){if(phase==='native')return;if(phase==='preparing'){operation.current?.abort();return;}close();}
 const dismissal=useRef(dismiss);dismissal.current=dismiss;
 useEffect(()=>{
  const d=dialog.current!;d.showModal();
  let live=true;checkPrintQuality(doc).then(q=>{if(live)setQuality(q);}).catch(()=>{if(live){setQuality('blocked');setError('Não foi possível verificar as permissões do PDF.');}});
  // Native dialog focus trap alone does not suppress global window keyboard handlers.
  const key=(e:KeyboardEvent)=>{
   if(e.key==='Escape'&&!e.isComposing){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)dismissal.current();return;}
   if(e.key==='F7'||e.key==='F8'||e.ctrlKey&&['o','f','s','p'].includes(e.key.toLowerCase())){e.preventDefault();e.stopImmediatePropagation();}
  };
  window.addEventListener('keydown',key,true);
  return()=>{live=false;operation.current?.abort();window.removeEventListener('keydown',key,true);if(d.open)d.close();};
 },[doc]);
 useEffect(()=>{setIndex(0);},[signature,paper,orientation,include]);
 async function marks():Promise<StoredMark[]>{
  if(!include)return [];
  const r=await window.marcialReader.listStudy(id);if(!r.ok)throw Error(r.error);return r.value;
 }
 useEffect(()=>{
  setPreview('');setPreviewStatus('');
  if(!page||!quality||quality==='blocked'||busy)return;
  const controller=new AbortController();let live=true,url='';
  setPreviewStatus('Preparando prévia…');
  (async()=>{
   const local=await marks();const {blob}=await capturePrintPage(doc,page,paper,orientation,quality,local,controller.signal,true);
   if(!live)return;url=URL.createObjectURL(blob);setPreview(url);setPreviewStatus('');
  })().catch(()=>{if(live)setPreviewStatus('Não foi possível gerar a prévia.');});
  return()=>{live=false;controller.abort();if(url)URL.revokeObjectURL(url);};
 },[doc,id,page,paper,orientation,include,quality,busy]);
 async function submit(){
  if(busyRef.current||!pages.length||rangeError||!quality||quality==='blocked')return;
  busyRef.current=true;setError('');setPhase('preparing');setProgress('Preparando páginas…');const controller=new AbortController();operation.current=controller;
  try{
   const local=await marks(),images:Uint8Array[]=[];let total=0,pixels=0;
   for(const p of pages){
    controller.signal.throwIfAborted();setProgress('Preparando página '+(images.length+1)+' de '+pages.length+'…');
    const result=await capturePrintPage(doc,p,paper,orientation,quality,local,controller.signal);
    total+=result.blob.size;pixels+=result.pixels;
    if(total>MAX_PRINT_BYTES||pixels>MAX_PRINT_PIXELS)throw Error('Limite de impressão excedido. Selecione menos páginas.');
    images.push(new Uint8Array(await result.blob.arrayBuffer()));
   }
   controller.signal.throwIfAborted();setPhase('native');setProgress('Aguardando diálogo de impressão do sistema…');
   const r=await window.marcialReader.printPdf(id,{paper,orientation,pages:images});if(!r.ok)throw Error(r.error);
   if(r.value.canceled){setProgress('Impressão cancelada.');return;}
   notice('Impressão encaminhada ao sistema · '+r.value.pages+' página(s).');close();
  }catch(e){if(controller.signal.aborted)setProgress('Preparação cancelada.');else setError((e as Error).message||'Falha na impressão.');}
  finally{operation.current=null;busyRef.current=false;setPhase('idle');}
 }
 return <dialog className="print-dialog" ref={dialog} data-testid="print-dialog" aria-labelledby="print-title" onCancel={e=>{e.preventDefault();dismiss();}}>
  <div className="print-head"><div><h2 id="print-title">Imprimir PDF</h2><small>{title} · {doc.numPages} página(s)</small></div><button type="button" aria-label="Fechar impressão" data-testid="print-close" className="button" disabled={phase==='native'} onClick={dismiss}>×</button></div>
  <div className="print-body">
   <div className="print-settings">
    <fieldset disabled={busy||quality==='blocked'}><legend>Páginas</legend>
     <label><input type="radio" name="print-range" checked={scope==='all'} onChange={()=>setScope('all')} data-testid="print-all"/> Todas as páginas</label>
     <label><input type="radio" name="print-range" checked={scope==='current'} onChange={()=>setScope('current')} data-testid="print-current"/> Página atual ({current})</label>
     <label><input type="radio" name="print-range" checked={scope==='range'} onChange={()=>setScope('range')} data-testid="print-custom"/> Intervalo personalizado</label>
     <input aria-label="Intervalo de páginas" data-testid="print-range" value={range} maxLength={250} disabled={scope!=='range'} onChange={e=>setRange(e.target.value)} placeholder="Ex.: 1, 3-5"/>
     <small>Máximo de {MAX_PRINT_PAGES} páginas por lote.</small>
     {rangeError&&<span role="alert" data-testid="print-range-error">{rangeError}</span>}
    </fieldset>
    <fieldset disabled={busy||quality==='blocked'}><legend>Papel e orientação</legend>
     <label>Formato<select data-testid="print-paper" aria-label="Formato de papel" value={paper} onChange={e=>setPaper(e.target.value as Paper)}><option value="A4">A4</option><option value="Letter">Carta</option></select></label>
     <label>Orientação<select data-testid="print-orientation" aria-label="Orientação do papel" value={orientation} onChange={e=>setOrientation(e.target.value as Orientation)}><option value="portrait">Retrato</option><option value="landscape">Paisagem</option></select></label>
     <small>Ajustar à página, margens de 10 mm. Orientação original do arquivo; sem papel escuro.</small>
    </fieldset>
    <fieldset disabled={busy||quality==='blocked'}><legend>Marcações</legend><label><input type="checkbox" data-testid="print-marks" checked={include} onChange={e=>setInclude(e.target.checked)}/> Incluir marcações locais</label><small>As notas são representadas por ícones; comentários e etiquetas podem ser exportados no Caderno.</small></fieldset>
    {quality==='blocked'&&<p role="alert" data-testid="print-blocked">Impressão indisponível: o PDF não permite imprimir ou suas permissões não puderam ser verificadas.</p>}
    {quality==='low'&&<p role="status">PDF autoriza apenas impressão em baixa resolução (96 dpi).</p>}
    {quality===null&&<p role="status">Verificando permissões…</p>}
   </div>
   <div className="print-preview"><strong>Prévia</strong><div className="print-sheet" data-testid="print-sheet" style={{aspectRatio:w+'/'+h,maxWidth:orientation==='landscape'?'100%':'260px',padding:10/w*100+'%'}}>{preview?<img src={preview} alt={'Prévia da página '+page} data-testid="print-preview"/>:<span>{previewStatus||'Sem prévia disponível'}</span>}</div>
    <div className="print-preview-nav"><button type="button" className="button" data-testid="print-preview-prev" aria-label="Página anterior da prévia" disabled={at===0||busy} onClick={()=>setIndex(at-1)}>‹</button><span data-testid="print-count" role="status">{pages.length?('Página '+(at+1)+' de '+pages.length+' · PDF '+page):'Nenhuma página'}</span><button type="button" className="button" data-testid="print-preview-next" aria-label="Próxima página da prévia" disabled={at>=pages.length-1||busy} onClick={()=>setIndex(at+1)}>›</button></div>
   </div>
  </div>
  <div className="print-foot"><div role="status" data-testid="print-status">{error||progress||'A impressora será escolhida no diálogo do sistema. Original preservado.'}</div><div><button className="button" type="button" data-testid="print-cancel" onClick={dismiss} disabled={phase==='native'}>{phase==='preparing'?'Cancelar preparação':'Cancelar'}</button><button className="primary" type="button" data-testid="print-submit" disabled={busy||!quality||quality==='blocked'||!!rangeError||!pages.length||!preview} onClick={()=>void submit()}>{busy?'Aguarde…':'Imprimir ('+pages.length+')'}</button></div></div>
 </dialog>;
}
