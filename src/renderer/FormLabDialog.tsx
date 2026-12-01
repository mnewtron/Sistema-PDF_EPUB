import React,{useEffect,useRef,useState} from 'react';
import type {FormLabJob} from '../shared/contracts';
import {formTotal,parseFormData,exportFormData} from './workflow-f1002def';
const initial:FormLabJob={sample:'normal',mode:'inspect',name:'',quantity:'1',price:'0.00',checked:false,radio:'A',choice:'Estudo',extra:false,extraText:''};
export function FormLabDialog({close}:{close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 const [job,setJob]=useState(initial),[busy,setBusy]=useState(false),[status,setStatus]=useState(''),[diagnosis,setDiagnosis]=useState('');
 useEffect(()=>{const d=ref.current!;d.showModal();return()=>{if(d.open)d.close();};},[]);
 function update<K extends keyof FormLabJob>(k:K,v:FormLabJob[K]){setJob(j=>({...j,[k]:v}));setStatus('');}
 const [jsonText,setJsonText]=useState('');
 const total=formTotal(job.quantity,job.price);
 async function run(mode:FormLabJob['mode']){
  if(busy)return;setBusy(true);setStatus('Processando amostra…');
  try{const r=await window.marcialReader.formLab({...job,mode});if(!r.ok){setStatus(r.error);return;}if(r.value.diagnosis){setDiagnosis(r.value.diagnosis);setStatus(r.value.diagnosis==='normal'?'AcroForm identificado: 7 campos.':r.value.diagnosis==='active'?'Bloqueado: ação JavaScript detectada; nada executado.':'Bloqueado: XFA não suportado.');}else setStatus(r.value.canceled?'Salvamento cancelado.':'Cópia salva: '+r.value.name+' · Total: '+r.value.total);}
  catch{setStatus('Operação não concluída.');}finally{setBusy(false);}
 }
 let dataValid=false;try{exportFormData(job);dataValid=true;}catch{}
 const valid=job.sample==='normal'&&diagnosis==='normal'&&dataValid;
 function loadData(){try{const next=parseFormData(jsonText);setJob(next);setStatus('Dados JSON importados; total recalculado.');}catch(e){setStatus((e as Error).message+' Campos anteriores preservados.');}}
 function showData(){try{setJsonText(exportFormData(job));setStatus('Dados JSON preparados para copiar.');}catch(e){setStatus((e as Error).message);}}
 return <dialog ref={ref} className="print-dialog" data-testid="form-lab-dialog" aria-labelledby="form-lab-title" onCancel={e=>{e.preventDefault();if(!busy)close();}}>
 <div className="print-head"><h2 id="form-lab-title">Formulários PDF · laboratório</h2></div>
 <div className="convert-settings">
 <p>Somente amostras sintéticas fixas; use dados fictícios. Nenhum PDF pessoal ou aberto é processado. Não executa JavaScript nem fórmulas do PDF.</p>
 <label>Amostra <select data-testid="form-sample" disabled={busy} value={job.sample} onChange={e=>{setJob({...initial,sample:e.target.value as FormLabJob['sample']});setDiagnosis('');setStatus('');setJsonText('');}}><option value="normal">AcroForm de demonstração</option><option value="active">Ação JavaScript (bloqueio)</option><option value="xfa">XFA (diagnóstico)</option></select></label>
 <button type="button" className="button" data-testid="form-inspect" disabled={busy} onClick={()=>void run('inspect')}>Identificar formulário</button>
 {job.sample==='normal'&&diagnosis==='normal'&&<fieldset disabled={busy}><legend>Campos AcroForm</legend>
 <label>Nome fictício (obrigatório) <input data-testid="form-name" value={job.name} maxLength={60} onChange={e=>update('name',e.target.value)}/></label>
 <label>Quantidade (1–999) <input data-testid="form-quantity" inputMode="numeric" value={job.quantity} maxLength={3} onChange={e=>update('quantity',e.target.value)}/></label>
 <label>Preço unitário (0–9999,99) <input data-testid="form-price" inputMode="decimal" value={job.price} maxLength={7} onChange={e=>update('price',e.target.value)}/></label>
 <p> total calculado (BRL): <output data-testid="form-total">{total||'Dados numéricos inválidos'}</output></p>
 <label><input type="checkbox" data-testid="form-checked" checked={job.checked} onChange={e=>update('checked',e.target.checked)}/> Confirmação</label>
 <fieldset><legend>Modalidade</legend>{(['A','B'] as const).map(v=><label key={v}><input type="radio" name="form-radio" data-testid={'form-radio-'+v} checked={job.radio===v} onChange={()=>update('radio',v)}/> {v}</label>)}</fieldset>
 <label>Categoria <select data-testid="form-choice" value={job.choice} onChange={e=>update('choice',e.target.value as FormLabJob['choice'])}>{['Estudo','Consulta','Arquivo'].map(v=><option key={v}>{v}</option>)}</select></label>
 <label><input type="checkbox" data-testid="form-extra" checked={job.extra} onChange={e=>{setJob(j=>({...j,extra:e.target.checked,extraText:''}));setStatus('');}}/> Criar campo adicional de texto</label>
 {job.extra&&<label>Campo adicional <input data-testid="form-extraText" value={job.extraText} maxLength={60} onChange={e=>update('extraText',e.target.value)}/></label>}
 <fieldset><legend>Dados JSON (somente amostra normal)</legend><p>Copie ou cole dados fictícios. Não são aceitos caminhos, scripts ou total informado; o total é recalculado.</p><label>JSON de campos<textarea data-testid="form-json" rows={6} maxLength={2048} value={jsonText} onChange={e=>setJsonText(e.target.value)}/></label><button className="button" data-testid="form-json-export" disabled={!valid} onClick={showData}>Preparar JSON</button> <button className="button" data-testid="form-json-import" disabled={!jsonText.trim()} onClick={loadData}>Importar JSON</button></fieldset>
 </fieldset>}
 <p>O total é calculado no aplicativo em centavos inteiros. Se campos forem alterados em outro leitor, o total não será recalculado automaticamente. A cópia para impressão fixa as aparências dos campos; a cópia preenchível permanece interativa.</p>
 <p role="status" data-testid="form-status">{status}</p><div className="tool-group"><button className="primary" data-testid="form-fill" disabled={busy||!valid} onClick={()=>void run('fill')}>Salvar preenchível</button><button className="button" data-testid="form-print" disabled={busy||!valid} onClick={()=>void run('print')}>Salvar cópia para impressão</button><button className="button" data-testid="form-close" disabled={busy} onClick={close}>Fechar</button></div>
 </div></dialog>;
}
