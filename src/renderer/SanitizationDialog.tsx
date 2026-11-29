import React,{useEffect,useRef,useState} from 'react';
import type {SanitizationJob} from '../shared/contracts';
export function SanitizationDialog({close}:{close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 const [sample,setSample]=useState<SanitizationJob['sample']>('normal'),[mode,setMode]=useState<SanitizationJob['mode']>('sanitize');
 const [targets,setTargets]=useState<SanitizationJob['targets']>([]),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState('');
 useEffect(()=>{const d=ref.current!;d.showModal();return()=>{if(d.open)d.close();};},[]);
 function changeSample(v:SanitizationJob['sample']){setSample(v);setMode('sanitize');setTargets([]);setConfirmed(false);setStatus('');}
 function changeMode(v:SanitizationJob['mode']){setMode(v);setTargets([]);setConfirmed(false);setStatus('');}
 async function submit(e:React.FormEvent){
  e.preventDefault();if(busy||!confirmed||(mode==='redact'&&!targets.length))return;
  setBusy(true);setStatus('Verificando amostra e preparando cópia…');
  try{const r=await window.marcialReader.sanitizePdf({sample,mode,targets,confirmed});setStatus(r.ok?(r.value.canceled?'Salvamento cancelado.':'Cópia verificada salva: '+r.value.name):r.error);}
  catch{setStatus('Falha na operação.');}finally{setBusy(false);setConfirmed(false);}
 }
 return <dialog ref={ref} className="print-dialog" data-testid="sanitization-dialog" aria-labelledby="sanitization-title" onCancel={e=>{e.preventDefault();if(!busy)close();}}>
  <div className="print-head"><h2 id="sanitization-title">Sanitizar e ocultar definitivamente · laboratório</h2></div>
  <form className="convert-settings" onSubmit={submit}>
   <p>Somente amostras sintéticas fixas. Nenhum PDF pessoal ou aberto é processado.</p>
   <fieldset disabled={busy}><legend>Amostra e operação</legend>
    <label>Amostra <select data-testid="sanitize-sample" value={sample} onChange={e=>changeSample(e.target.value as SanitizationJob['sample'])}><option value="normal">Documento de demonstração (2 páginas)</option><option value="signed">Indicador de assinatura (simulação sem validade)</option></select></label>
    <label>Operação <select data-testid="sanitize-mode" value={mode} disabled={sample==='signed'} onChange={e=>changeMode(e.target.value as SanitizationJob['mode'])}><option value="sanitize">Somente sanitização</option><option value="redact">Sanitização + redação definitiva</option></select></label>
   </fieldset>
   {sample==='normal'&&<fieldset disabled={busy}><legend>Prévia da amostra: trechos previstos</legend>
    <p>Texto público e texto preservado das duas páginas permanecem. Marque os trechos fictícios a retirar na opção de redação definitiva.</p>
    {(['p1','p2'] as const).map((id,i)=><label key={id}><input data-testid={'sanitize-'+id} type="checkbox" disabled={mode!=='redact'} checked={targets.includes(id)} onChange={e=>{setTargets(old=>e.target.checked?[...old,id]:old.filter(t=>t!==id));setConfirmed(false);}}/> Página {i+1}: MR_SIGILO_P{i+1}_FICTICIO</label>)}
    <p>A sanitização retira metadados, anexos, anotações, ações e texto invisível. Os trechos selecionados são substituídos por [TRECHO REMOVIDO] na cópia reconstruída; não ficam sob uma tarja.</p>
   </fieldset>}
   <p role="note" data-testid="sanitize-warning">A sanitização altera o documento e pode invalidar assinaturas digitais. Indicadores de assinatura bloqueiam a operação; esta etapa não valida certificados nem assinaturas. O original permanece intacto.</p>
   <label><input type="checkbox" data-testid="sanitize-confirm" checked={confirmed} disabled={busy} onChange={e=>setConfirmed(e.target.checked)}/> Entendi: somente cópia de demonstração, sem alteração do original.</label>
   <p role="status" data-testid="sanitize-status">{status}</p>
   <div className="tool-group"><button data-testid="sanitize-submit" type="submit" className="primary" disabled={busy||!confirmed||(mode==='redact'&&!targets.length)}>{sample==='signed'?'Verificar bloqueio':'Gerar cópia verificada'}</button><button data-testid="sanitize-close" type="button" className="button" disabled={busy} onClick={close}>Fechar</button></div>
  </form>
 </dialog>;
}
