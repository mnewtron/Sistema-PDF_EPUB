import React,{useEffect,useRef,useState} from 'react';
import type {SignatureValidationJob,SignatureValidationReport} from '../shared/contracts';
const samples={visual:'Marca visual sem assinatura digital',self:'CMS íntegro / autossinado',tampered:'CMS adulterado',expired:'Certificado expirado na referência',issued:'Cadeia e LCR fictícias / não listado',revoked:'Certificado revogado na LCR fictícia'} as const;
const values:Record<string,string>={absent:'Ausente',valid:'Íntegra',invalid:'Falha de integridade',none:'Nenhum',full:'Integral (exceto reserva CMS)','not-applicable':'Não se aplica','expired':'Expirado na referência','not-yet-valid':'Ainda não válido na referência','within-reference':'Dentro do período na referência','unknown-issuer':'Emissor não confiável','lab-root-only':'Cadeia verificada somente na raiz fictícia','unknown-offline':'Inconclusiva offline','not-listed-lab':'Não listado na LCR fictícia de referência','revoked-lab':'Revogado na LCR fictícia de referência','not-demonstrated':'Conformidade não demonstrada','not-icp-brasil':'Não é ICP-Brasil','no-signature':'Sem assinatura digital','invalid-integrity':'Integridade inválida','expired-reference':'Certificado expirado na referência','revoked-reference':'Certificado revogado na referência','inconclusive':'Inconclusivo para confiança e validade reais'};
const labels:Record<keyof SignatureValidationReport,string>={sample:'Amostra',reference:'Referência simulada UTC',sourceSha256:'SHA-256 da amostra',integrity:'Integridade criptográfica',coverage:'Cobertura',certificate:'Titular fictício',issuer:'Emissor fictício',fingerprint:'Impressão digital SHA-256',validFrom:'Válido desde (UTC)',validUntil:'Válido até (UTC)',validity:'Período de validade',trust:'Cadeia de confiança',revocation:'Revogação',timestamp:'Carimbo de tempo confiável',pades:'PAdES',icp:'ICP-Brasil',overall:'Resultado'};
export function SignatureValidationDialog({close}:{close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 const [sample,setSample]=useState<SignatureValidationJob['sample']>('visual'),[report,setReport]=useState<SignatureValidationReport|null>(null),[busy,setBusy]=useState(false),[status,setStatus]=useState('');
 useEffect(()=>{const d=ref.current!;d.showModal();return()=>{if(d.open)d.close();};},[]);
 async function verify(save:boolean){
  if(busy)return;setBusy(true);setStatus('Verificando amostra…');if(!save)setReport(null);
  try{const r=await window.marcialReader.validateSignature({sample,save});if(r.ok){setReport(r.value.report);setStatus(r.value.canceled?'Salvamento cancelado.':r.value.name?'Relatório salvo: '+r.value.name:'Verificação concluída.');}else{setReport(null);setStatus(r.error);}}
  catch{setReport(null);setStatus('Verificação inconclusiva.');}finally{setBusy(false);}
 }
 return <dialog ref={ref} className="print-dialog" data-testid="signature-validation-dialog" aria-labelledby="signature-validation-title" onCancel={e=>{e.preventDefault();if(!busy)close();}}>
  <div className="print-head"><h2 id="signature-validation-title">Validar assinaturas · laboratório</h2></div>
  <div className="convert-settings">
   <p>Seis amostras fixas. Sem abertura de arquivos pessoais, confiança no sistema, consulta externa ou uso de certificado real. Data de referência simulada: 29/11/2026, 15:00 UTC. Não é validação atual de documentos reais.</p>
   <label>Amostra <select data-testid="verify-sample" disabled={busy} value={sample} onChange={e=>{setSample(e.target.value as SignatureValidationJob['sample']);setReport(null);setStatus('');}}>{Object.entries(samples).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
   <p data-testid="verify-warning">Integridade não significa confiança. LCR fictícia não comprova revogação real. Sem carimbo confiável, PAdES não demonstrado, sem ICP-Brasil. Nenhuma validade jurídica é afirmada.</p>
   <p role="status" data-testid="verify-status">{status}</p>
   {report&&<dl data-testid="verify-report" style={{overflowWrap:'anywhere'}}>{(Object.keys(labels) as (keyof SignatureValidationReport)[]).map(k=><React.Fragment key={k}><dt>{labels[k]}</dt><dd data-testid={'verify-field-'+k}>{k==='sample'?samples[report.sample]:values[report[k]]??report[k]}</dd></React.Fragment>)}</dl>}
   <div className="tool-group"><button data-testid="verify-submit" className="primary" disabled={busy} onClick={()=>void verify(false)}>Verificar amostra</button><button data-testid="verify-save" className="button" disabled={busy||!report} onClick={()=>void verify(true)}>Salvar relatório JSON</button><button data-testid="verify-close" className="button" disabled={busy} onClick={close}>Fechar</button></div>
  </div>
 </dialog>;
}
