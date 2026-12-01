import React,{useEffect,useRef,useState} from 'react';
import type {OcrBatchCatalog,OcrBatchItem,OcrBatchState,OcrPdfLanguage,ScannerWiaStatus} from '../shared/contracts';
import {queueLanguage} from './workflow-f1002def';
const statusLabels={queued:'Na fila',running:'Processando',done:'Concluído',error:'Falha',canceled:'Cancelado'} as const;
export function OcrBatchDialog({close}:{close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null),alive=useRef(true),lock=useRef(false);
 const [catalog,setCatalog]=useState<OcrBatchCatalog[]>([]),[queue,setQueue]=useState<OcrBatchItem[]>([]),[state,setState]=useState<OcrBatchState|null>(null),[message,setMessage]=useState(''),[busy,setBusy]=useState<'start'|'save'|'scan'|null>(null),[scan,setScan]=useState<ScannerWiaStatus|null>(null),[selected,setSelected]=useState('');
 const bridge=window.marcialReader,processing=state?.status==='running',disabled=processing||!!busy;
 useEffect(()=>{const d=ref.current!;alive.current=true;d.showModal();
  void bridge.ocrBatchCatalog().then(r=>{if(!alive.current)return;if(r.ok){setCatalog(r.value);setQueue(r.value.filter(x=>['por','pdf','eng'].includes(x.id)).map(x=>({id:x.id,language:x.language})));}else setMessage(r.error);}).catch(()=>{if(alive.current)setMessage('Falha ao carregar amostras.');});
  return()=>{alive.current=false;void bridge.ocrBatchClear();if(d.open)d.close();};
 },[]);
 useEffect(()=>{if(!processing)return;let valid=true,inFlight=false;const timer=window.setInterval(()=>{
  if(inFlight)return;inFlight=true;void bridge.ocrBatchStatus().then(r=>{if(valid&&alive.current){if(r.ok){setState(r.value);if(r.value?.status!=='running')setMessage(r.value?.status==='canceled'?'Lote cancelado. Resultados já concluídos preservados.':'Lote encerrado. Confira sucessos e falhas.');}else setMessage(r.error);}}).catch(()=>{if(valid&&alive.current)setMessage('Não foi possível consultar o progresso.');}).finally(()=>{inFlight=false;});
 },180);return()=>{valid=false;window.clearInterval(timer);};},[processing]);
 function toggle(id:string){setQueue(q=>q.some(x=>x.id===id)?q.filter(x=>x.id!==id):[...q,{id,language:catalog.find(x=>x.id===id)!.language}]);}
 function shift(index:number,offset:number){setQueue(q=>{const n=[...q],j=index+offset;if(j<0||j>=n.length)return q;[n[index],n[j]]=[n[j],n[index]];return n;});}
 async function guarded<T>(kind:'start'|'save'|'scan',call:()=>Promise<T>,apply:(r:T)=>void){
  if(lock.current)return;lock.current=true;setBusy(kind);setMessage('');
  try{const r=await call();if(alive.current)apply(r);}catch{if(alive.current)setMessage('Falha na operação.');}finally{lock.current=false;if(alive.current)setBusy(null);}
 }
 function start(){void guarded('start',()=>bridge.ocrBatchStart({version:1,items:queue}),r=>{if(r.ok){setState(r.value);setSelected(queue[0].id);setMessage('Processamento iniciado.');}else setMessage(r.error);});}
 function save(type:'report'|'pdf'){void guarded('save',()=>bridge.ocrBatchSave(type),r=>setMessage(r.ok?(r.value.canceled?'Salvamento cancelado. Resultados preservados.':'Salvo: '+r.value.name):r.error));}
 function scanner(){void guarded('scan',()=>bridge.ocrBatchScanner(),r=>{if(r.ok)setScan(r.value);else setMessage(r.error);});}
 const [bulkLanguage,setBulkLanguage]=useState<'default'|'por'|'eng'|'por+eng'>('default');
 const selectedResult=state?.items.find(i=>i.id===selected);
 return <dialog ref={ref} className="library-dialog batch-dialog" data-testid="ocr-batch-dialog" aria-labelledby="ocr-batch-title" onCancel={e=>{e.preventDefault();if(!disabled)close();}}>
  <header><div><h2 id="ocr-batch-title">OCR em lote · laboratório</h2><p>F6-04 · fila sequencial, progresso e relatórios · offline</p></div><button className="button" data-testid="batch-close" disabled={disabled} onClick={close}>Fechar</button></header>
  <p className="prep-notice">Somente amostras fictícias verificadas. O PDF aberto não é processado. Nenhum scanner será acionado automaticamente. Salve os resultados fora da pasta do projeto.</p>
  <fieldset disabled={disabled}><legend>Amostras disponíveis</legend><div className="batch-catalog">
   {catalog.map(x=><label key={x.id}><input type="checkbox" data-testid={'batch-select-'+x.id} checked={queue.some(i=>i.id===x.id)} onChange={()=>toggle(x.id)}/>{x.label}</label>)}
  </div><div className="ocr-controls"><button className="button" data-testid="batch-all" onClick={()=>setQueue(catalog.filter(x=>x.id!=='failure').map(x=>({id:x.id,language:x.language})))}>Selecionar todas as reais de teste</button><button className="button" data-testid="batch-clear-list" onClick={()=>setQueue([])}>Limpar seleção</button></div>
   <label>Idioma da fila <select data-testid="batch-bulk-language" value={bulkLanguage} onChange={e=>setBulkLanguage(e.target.value as typeof bulkLanguage)}><option value="default">Padrão de cada amostra</option><option value="por">Português</option><option value="eng">Inglês</option><option value="por+eng">Português + inglês</option></select></label> <button className="button" data-testid="batch-apply-language" disabled={!queue.length} onClick={()=>setQueue(q=>queueLanguage(q,catalog,bulkLanguage))}>Aplicar à fila</button>
   <h3>Fila de processamento ({queue.length})</h3>
   {queue.map((x,index)=><div key={x.id} className="batch-queue-row" data-testid="batch-queue-row"><span>{index+1}. {catalog.find(c=>c.id===x.id)?.label}</span><label>Idioma <select data-testid={'batch-language-'+x.id} value={x.language} onChange={e=>setQueue(q=>q.map(y=>y.id===x.id?{...y,language:e.target.value as OcrPdfLanguage}:y))}>{x.id==='pdf'&&<option value="auto">Por página</option>}<option value="por">Português</option><option value="eng">Inglês</option><option value="por+eng">Português + inglês</option></select></label><button className="button" aria-label={'Mover '+x.id+' para cima'} data-testid={'batch-up-'+x.id} disabled={index===0} onClick={()=>shift(index,-1)}>↑</button><button className="button" aria-label={'Mover '+x.id+' para baixo'} data-testid={'batch-down-'+x.id} disabled={index===queue.length-1} onClick={()=>shift(index,1)}>↓</button></div>)}
  </fieldset>
  <div className="ocr-controls"><button className="button primary" data-testid="batch-start" disabled={disabled||!queue.length} onClick={start}>Iniciar lote</button><button className="button" data-testid="batch-cancel" disabled={!processing} onClick={()=>void bridge.ocrBatchCancel()}>Cancelar lote</button><button className="button" data-testid="batch-report" disabled={disabled||!state} onClick={()=>save('report')}>Salvar relatório TXT</button><button className="button" data-testid="batch-pdf" disabled={disabled||!state?.pdfReady} onClick={()=>save('pdf')}>Salvar PDF pesquisável como</button></div>
  <p data-testid="batch-message" role="status">{message}</p>
  {state&&<section data-testid="batch-results">
   <div className="ocr-metrics"><strong data-testid="batch-state">{state.status==='running'?'Em execução':state.status==='canceled'?'Cancelado':'Encerrado'}</strong><span data-testid="batch-counts">{state.counts.done} concluído(s) · {state.counts.error} falha(s) · {state.counts.canceled} cancelado(s) · {state.finished}/{state.total} encerrados</span></div>
   <label className="batch-progress">Etapas OCR: {state.processedSteps}/{state.totalSteps} ({state.percentage}%)<progress data-testid="batch-progress" max={state.totalSteps} value={state.processedSteps}/></label>
   <div className="batch-results-grid">{state.items.map(i=><button key={i.id} type="button" className={'batch-result '+(selected===i.id?'selected':'')} data-testid={'batch-result-'+i.id} aria-pressed={selected===i.id} onClick={()=>setSelected(i.id)}><span><strong>{i.label}</strong><small>{i.language} · {i.stepsDone}/{i.steps} etapas</small></span><span data-status={i.status}>{statusLabels[i.status]}{i.accuracy!==null?' · '+i.accuracy.toLocaleString('pt-BR')+'%':''}</span></button>)}</div>
   {selectedResult&&<div><p data-testid="batch-detail">{selectedResult.message}{selectedResult.elapsedMs!==null?' · '+selectedResult.elapsedMs+' ms':''}</p><label>Texto reconhecido<textarea data-testid="batch-text" readOnly value={selectedResult.text} rows={5}/></label></div>}
  </section>}
  <section className="batch-scanner"><h3>Scanner Windows (WIA)</h3><p>Verificação da disponibilidade do dispositivo. A captura física e o OCR de imagens pessoais ainda não estão habilitados.</p>
   <div className="ocr-controls"><button className="button" data-testid="batch-scanner" disabled={disabled} onClick={scanner}>Verificar scanners</button><button className="button" disabled={busy!=='scan'} onClick={()=>void bridge.ocrBatchCancel()}>Cancelar diagnóstico</button></div>
   {scan&&<p data-testid="batch-scanner-result" role="status">{scan.count!==null?'Detectados: '+scan.count+' · ':''}{scan.message}</p>}
  </section>
 </dialog>;
}
