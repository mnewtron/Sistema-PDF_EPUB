import React,{useEffect,useRef,useState} from 'react';
import type {PipelineJob,PipelineSample,PipelineRow,PipelineState} from '../shared/contracts';
const labels:Record<PipelineSample,string>={estudo:'Estudo (2 páginas)',consulta:'Consulta (1 página)',active:'JavaScript',xfa:'XFA',portfolio:'Portfólio'};
const diagnoses={normal:'Compatível',active:'JavaScript/ação ativa — bloqueado',xfa:'XFA — não suportado',portfolio:'Portfólio — não suportado'};
const statuses={pending:'Aguardando',running:'Processando',done:'Concluído',blocked:'Bloqueado',canceled:'Cancelado',error:'Erro'};
export function PipelineDialog({close}:{close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 const [samples,setSamples]=useState<PipelineSample[]>(Object.keys(labels) as PipelineSample[]),[pipeline,setPipeline]=useState<PipelineJob['pipeline']>('rotate-compress'),[rows,setRows]=useState<PipelineRow[]|null>(null),[state,setState]=useState<PipelineState|null>(null),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState('');
 useEffect(()=>{const d=ref.current!;d.showModal();return()=>{if(d.open)d.close();};},[]);
 useEffect(()=>{if(!busy)return;let live=true;const id=setInterval(()=>{void window.marcialReader.pipelineStatus().then(r=>{if(live&&r.ok&&r.value)setState(r.value);}).catch(()=>{});},150);return()=>{live=false;clearInterval(id);};},[busy]);
 function invalidate(){setRows(null);setState(null);setConfirmed(false);setStatus('');}
 async function preview(){setBusy(true);invalidate();try{const r=await window.marcialReader.pipelinePreview({samples,pipeline});if(r.ok){setRows(r.value);setStatus('Prévia pronta. Diagnóstico será verificado no motor ao executar.');}else setStatus(r.error);}catch{setStatus('Prévia não concluída.');}finally{setBusy(false);}}
 async function start(){setBusy(true);setState(null);setStatus('Escolha a pasta de destino…');try{const r=await window.marcialReader.pipelineStart(confirmed);if(!r.ok){setStatus(r.error);return;}setState(r.value.state??null);setStatus(r.value.state?(r.value.state.status==='canceled'?'Lote cancelado.':r.value.state.status==='error'?'Lote com erro.':'Lote concluído.')+(r.value.state.report?' Relatório salvo.':' Relatório não salvo.'):'Seleção cancelada.');}catch{setStatus('Operação não concluída.');}finally{setBusy(false);invalidateAfterRun();}}
 function invalidateAfterRun(){setConfirmed(false);setRows(null);}
 async function cancel(){try{const r=await window.marcialReader.pipelineCancel();setStatus(r.ok?'Cancelamento solicitado.':r.error);}catch{setStatus('Cancelamento não confirmado.');}}
 const displayed=state?.rows??rows;
 return <dialog className="print-dialog" ref={ref} data-testid="pipeline-dialog" aria-labelledby="pipeline-title" onCancel={e=>{e.preventDefault();if(!busy)close();}}>
 <div className="print-head"><h2 id="pipeline-title">Automação em lote · laboratório</h2></div>
 <div className="convert-settings"><p>Somente cinco amostras sintéticas fixas. Nenhum PDF aberto ou arquivo arbitrário é processado. Não executa JavaScript, XFA nem anexos de portfólios.</p>
 <fieldset disabled={busy}><legend>Amostras</legend>{(Object.keys(labels) as PipelineSample[]).map(s=><label key={s}><input type="checkbox" data-testid={'pipeline-sample-'+s} checked={samples.includes(s)} onChange={e=>{setSamples(v=>e.target.checked?[...v,s]:v.filter(x=>x!==s));invalidate();}}/> {labels[s]}</label>)}</fieldset>
 <label>Pipeline <select data-testid="pipeline-preset" disabled={busy} value={pipeline} onChange={e=>{setPipeline(e.target.value as PipelineJob['pipeline']);invalidate();}}><option value="rotate-compress">Rotação 90° → compactação de fluxos</option><option value="compress-text">Compactação de fluxos → extração TXT</option><option value="rotate-compress-text">Rotação 90° → compactação → extração TXT</option></select></label>
 <p>Compactação sem perdas de texto; não garante arquivo menor. A extração guarda a ordem de páginas. Cópias exclusivas fora do projeto. Cancelar mantém saídas já publicadas; o relatório identifica saídas parciais.</p>
 <button className="button" data-testid="pipeline-preview" disabled={busy||!samples.length} onClick={()=>void preview()}>Preparar prévia</button>
 {displayed&&<div data-testid="pipeline-rows">{displayed.map(row=><p key={row.sample} data-testid={'pipeline-row-'+row.sample}><strong>{labels[row.sample]}</strong> — {diagnoses[row.diagnosis]} · {statuses[row.status]}<br/>{row.expected.length?row.expected.join(', '):'Sem saída'}{row.outputs.length>0?' · Salvos: '+row.outputs.map(o=>o.name).join(', '):''}</p>)}</div>}
 {state&&<p data-testid="pipeline-progress">{state.rows.filter(r=>!['pending','running'].includes(r.status)).length}/{state.rows.length} · {state.originalsPreserved===true?'Originais preservados.':''}</p>}
 <label><input type="checkbox" data-testid="pipeline-confirm" disabled={busy||!rows} checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Confirmo a prévia e a criação de cópias e relatório JSON.</label>
 <p data-testid="pipeline-status" role="status">{status}</p><div className="tool-group"><button className="primary" data-testid="pipeline-start" disabled={busy||!rows||!confirmed} onClick={()=>void start()}>Executar lote</button><button className="button" data-testid="pipeline-cancel" disabled={!busy} onClick={()=>void cancel()}>Cancelar lote</button><button className="button" data-testid="pipeline-close" disabled={busy} onClick={close}>Fechar</button></div></div></dialog>;
}
