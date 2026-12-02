import React,{useEffect,useRef,useState} from 'react';
import type {PDFDocumentProxy} from 'pdfjs-dist';
import {canConvert,conversionPages,maxPages,isImageFormat,type ConvertFormat,type ConvertScope} from './conversion-model';
import {prepareConversion,prepareEpubSections,prepareOfficeSections} from './conversion-render';
export function ConvertDialog({doc,id,title,current,close,notice,onStartBackgroundEpub}:{doc:PDFDocumentProxy;id:string;title:string;current:number;close:()=>void;notice:(s:string)=>void;onStartBackgroundEpub?:(pages:number[])=>void}){
 const ref=useRef<HTMLDialogElement>(null),operation=useRef<AbortController|null>(null),busyRef=useRef(false);
 const [format,setFormat]=useState<ConvertFormat>('txt'),[scope,setScope]=useState<ConvertScope>(doc.numPages<=200?'all':'current'),[range,setRange]=useState(String(current)),[dpi,setDpi]=useState(150);
 const [allowed,setAllowed]=useState<boolean|null>(null),[phase,setPhase]=useState<'idle'|'preparing'|'saving'>('idle'),[message,setMessage]=useState(''),[doneCount,setDoneCount]=useState(0);
 let pages:number[]=[],error='';try{pages=conversionPages(scope,doc.numPages,current,range,format);}catch(e){error=(e as Error).message;}
 const busy=phase!=='idle';
 function dismiss(){if(phase==='saving')return;if(phase==='preparing'){operation.current?.abort();return;}close();}
 const dismissal=useRef(dismiss);dismissal.current=dismiss;
 useEffect(()=>{
  const dialog=ref.current!;dialog.showModal();let live=true;
  doc.getPermissions().then(p=>{if(live)setAllowed(canConvert(p));}).catch(()=>{if(live)setAllowed(false);});
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!e.isComposing){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)dismissal.current();return;}if(e.key==='F7'||e.key==='F8'||e.ctrlKey&&['o','f','s','p'].includes(e.key.toLowerCase())){e.preventDefault();e.stopImmediatePropagation();}};
  window.addEventListener('keydown',key,true);
  return()=>{live=false;operation.current?.abort();window.removeEventListener('keydown',key,true);if(dialog.open)dialog.close();};
 },[doc]);
 async function submit(){
  if(busyRef.current||!allowed||!pages.length||error)return;
  if(format==='epub'&&onStartBackgroundEpub){
   onStartBackgroundEpub(pages);
   close();
   return;
  }
  busyRef.current=true;const ctrl=new AbortController();operation.current=ctrl;
  setDoneCount(0);setPhase('preparing');setMessage('Preparando exportação…');
  try{
   if(format==='epub'){
    const sections=await prepareEpubSections(doc,pages,ctrl.signal,n=>{setDoneCount(n);setMessage('Páginas preparadas (capítulos, texto e imagens): '+n+'/'+pages.length);},title);
    ctrl.signal.throwIfAborted();setPhase('saving');setMessage('Escolha o destino fora do projeto…');
    const r=await window.marcialReader.officeExport(id,{format:'epub',title,sections});if(!r.ok)throw Error(r.error);
    if(r.value.canceled){setMessage('Salvamento cancelado.');return;}
    setMessage('Salvo: '+r.value.name+' · livro EPUB com formatação e imagens; original preservado.');notice('Conversão concluída: '+r.value.name);return;
   }
   if(format==='docx'||format==='xlsx'||format==='pptx'){
    const sections=await prepareOfficeSections(doc,pages,ctrl.signal,n=>{setDoneCount(n);setMessage('Páginas preparadas: '+n+'/'+pages.length);});
    ctrl.signal.throwIfAborted();setPhase('saving');setMessage('Escolha o destino fora do projeto…');
    const r=await window.marcialReader.officeExport(id,{format,sections});if(!r.ok)throw Error(r.error);
    if(r.value.canceled){setMessage('Salvamento cancelado.');return;}
    setMessage('Salvo: '+r.value.name+' · reconstrução textual; original preservado.');notice('Conversão concluída: '+r.value.name);return;
   }
   const result=await prepareConversion(doc,pages,format==='pdfa'?'jpeg':format,dpi,ctrl.signal,n=>{setDoneCount(n);setMessage('Páginas preparadas: '+n+'/'+pages.length);});
   ctrl.signal.throwIfAborted();setPhase('saving');setMessage('Escolha o destino fora do projeto…');
   const job=format==='pdfa'?{format:'pdfa' as const,dpi,images:result.images!}:result.format==='txt'?{format:'txt' as const,text:result.text!,pages:result.pages!}:{format:result.format as 'png'|'jpeg',images:result.images!};
   const r=await window.marcialReader.convertPdf(id,job);if(!r.ok)throw Error(r.error);
   if(r.value.canceled){setMessage('Salvamento cancelado.');return;}
   setMessage('Salvo: '+r.value.name+' · '+pages.length+' página(s). Original preservado.'+(format==='pdfa'?' Candidato: valide PDF/A-2b externamente.':''));
   notice('Conversão concluída: '+r.value.name);
  }catch(e){setMessage(ctrl.signal.aborted?'Preparação cancelada.':(e as Error).message||'Falha na conversão.');}
  finally{operation.current=null;busyRef.current=false;setPhase('idle');}
 }
 return <dialog ref={ref} className="print-dialog convert-dialog" data-testid="convert-dialog" aria-labelledby="convert-title" onCancel={e=>{e.preventDefault();dismiss();}}>
  <div className="print-head"><div><h2 id="convert-title">Converter PDF</h2><small>{title} · {doc.numPages} página(s)</small></div><button className="button" data-testid="convert-close" disabled={phase==='saving'} onClick={dismiss} aria-label="Fechar conversão">×</button></div>
  <div className="print-settings convert-settings">
   <fieldset disabled={busy||allowed!==true}><legend>Formato de saída</legend><label>Converter para <select data-testid="convert-format" value={format} onChange={e=>{const next=e.target.value as ConvertFormat;setFormat(next);if(doc.numPages<=maxPages(next))setScope('all');setMessage('');}}><option value="txt">Texto (.txt)</option><option value="png">Imagem PNG (.png)</option><option value="jpeg">Imagem JPEG (.jpg)</option><option value="docx">Word (.docx) · texto</option><option value="xlsx">Excel (.xlsx) · linhas</option><option value="pptx">PowerPoint (.pptx) · slides</option><option value="epub">EPUB (.epub) · livro completo</option><option value="pdfa">PDF/A-2b (.pdf) · candidato visual</option></select></label>
   {(isImageFormat(format)||format==='pdfa')&&<label>Resolução <select data-testid="convert-dpi" value={dpi} onChange={e=>setDpi(Number(e.target.value))}><option value={96}>96 DPI · leve</option><option value={150}>150 DPI · equilibrada</option><option value={300}>300 DPI · alta</option></select></label>}
   <small>{format==='pdfa'?'Cópia visual rasterizada; perde texto pesquisável, links, formulários e metadados originais. Exige validação independente PDF/A-2b (veraPDF) antes de arquivamento.':format==='epub'?'Livro EPUB 3 refluível com parágrafos, títulos, itálico/cursiva, negrito e imagens incorporadas. Suporta livros inteiros (até 4.000 páginas e 32 MiB de texto).':format==='txt'?'Texto UTF-8 na ordem fornecida pelo PDF; não executa OCR. Páginas sem texto são identificadas.':isImageFormat(format)?'Uma imagem por página, com fundo branco e orientação do arquivo, sem marcas locais ou papel escuro. Não extrai imagens incorporadas individualmente.':'Reconstrução textual editável. Word: parágrafos; Excel: página, linha e texto; PowerPoint: slides de texto. Não replica layout, imagens, tabelas originais ou estilos; não faz OCR. Até 512 KiB / 4.000 linhas.'}</small></fieldset>
   <fieldset disabled={busy||allowed!==true}><legend>Páginas</legend>
   <label><input type="radio" name="convert-scope" data-testid="convert-all" checked={scope==='all'} onChange={()=>setScope('all')}/> Todas</label>
   <label><input type="radio" name="convert-scope" data-testid="convert-current" checked={scope==='current'} onChange={()=>setScope('current')}/> Atual ({current})</label>
   <label><input type="radio" name="convert-scope" data-testid="convert-custom" checked={scope==='range'} onChange={()=>setScope('range')}/> Intervalo</label>
   <input aria-label="Intervalo para conversão" data-testid="convert-range" value={range} maxLength={500} disabled={scope!=='range'} onChange={e=>setRange(e.target.value)} placeholder="Ex.: 1, 3-5"/>
   <small>Até {maxPages(format)} páginas por lote. Imagens grandes também têm limites de memória; lotes menores permitem concluir documentos longos.</small>
   {!error&&pages.length>0&&<p data-testid="convert-page-summary">Páginas de saída ({pages.length}): {pages.slice(0,20).join(", ")}{pages.length>20?", …":""}</p>}
   {error&&<span role="alert" data-testid="convert-range-error">{error}</span>}</fieldset>
   {allowed===false&&<p role="alert" data-testid="convert-blocked">PDF protegido ou permissões não verificáveis: conversão bloqueada.</p>}
   {allowed===null&&<p role="status">Verificando permissões…</p>}
   <small>TXT/Office/EPUB/PDF-A: arquivo único. PNG/JPEG: uma página gera um arquivo; várias páginas geram uma nova pasta numerada no destino escolhido.</small>
  </div>
  <div className="print-foot"><div className="convert-foot-status"><div role="status" data-testid="convert-status">{message||'Os arquivos originais não serão modificados.'}</div>{phase==='preparing'&&pages.length>0&&<div className="bg-progress-track"><div className="bg-progress-fill" style={{width:Math.min(100,Math.round(doneCount/pages.length*100))+'%'}}/></div>}</div><div><button className="button" data-testid="convert-cancel" disabled={phase==='saving'} onClick={dismiss}>{phase==='preparing'?'Cancelar preparação':'Fechar'}</button><button className="primary" data-testid="convert-submit" disabled={busy||allowed!==true||!!error||!pages.length} onClick={()=>void submit()}>{busy?'Aguarde…':format==='epub'&&onStartBackgroundEpub?'Converter em segundo plano ('+pages.length+')':'Exportar ('+pages.length+')'}</button></div></div>
 </dialog>;
}
