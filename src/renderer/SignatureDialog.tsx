import React,{useEffect,useRef,useState} from 'react';
import type {SignatureJob} from '../shared/contracts';
export function SignatureDialog({close}:{close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 const [mode,setMode]=useState<SignatureJob['mode']>('visual'),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState('');
 useEffect(()=>{const d=ref.current!;d.showModal();return()=>{if(d.open)d.close();};},[]);
 async function submit(e:React.FormEvent){
  e.preventDefault();if(busy||!confirmed)return;
  setBusy(true);setStatus('Preparando cópia fictícia…');
  try{const r=await window.marcialReader.signPdf({mode,confirmed});setStatus(r.ok?(r.value.canceled?'Salvamento cancelado.':'Cópia de demonstração salva: '+r.value.name):r.error);}
  catch{setStatus('Falha na demonstração.');}finally{setBusy(false);setConfirmed(false);}
 }
 return <dialog ref={ref} className="print-dialog" data-testid="signature-dialog" aria-labelledby="signature-title" onCancel={e=>{e.preventDefault();if(!busy)close();}}>
  <div className="print-head"><h2 id="signature-title">Assinaturas · laboratório</h2></div>
  <form className="convert-settings" onSubmit={submit}>
   <p>Somente amostra sintética de duas páginas. Não aceita documentos pessoais, imagens de assinatura, certificados reais ou chaves de usuário.</p>
   <fieldset disabled={busy}><legend>Modalidade</legend>
    <label><input type="radio" data-testid="sign-visual" name="sign-mode" checked={mode==='visual'} onChange={()=>{setMode('visual');setConfirmed(false);setStatus('');}}/> Marca visual fictícia</label>
    <label><input type="radio" data-testid="sign-digital" name="sign-mode" checked={mode==='digital'} onChange={()=>{setMode('digital');setConfirmed(false);setStatus('');}}/> Assinatura digital fictícia (CMS)</label>
   </fieldset>
   {mode==='visual'?<p data-testid="sign-explanation">A marca visual é apenas texto gráfico; não comprova identidade nem integridade criptográfica.</p>:<p data-testid="sign-explanation">RSA-2048 / SHA-256 com certificado autossinado efêmero de laboratório. A assinatura não é confiável, não é ICP-Brasil e não possui carimbo de tempo confiável. O certificado de teste não é importado para o sistema. Alterações posteriores podem invalidar a assinatura.</p>}
   <p data-testid="sign-warning">Nenhuma validade jurídica ou identidade é afirmada. A validação de confiança, PAdES e certificados reais é reservada à etapa seguinte. O original não é modificado.</p>
   <label><input type="checkbox" data-testid="sign-confirm" checked={confirmed} disabled={busy} onChange={e=>setConfirmed(e.target.checked)}/> Entendi que esta é uma demonstração sem identidade confiável.</label>
   <p role="status" data-testid="sign-status">{status}</p>
   <div className="tool-group"><button data-testid="sign-submit" type="submit" className="primary" disabled={busy||!confirmed}>Gerar cópia de demonstração</button><button data-testid="sign-close" type="button" className="button" disabled={busy} onClick={close}>Fechar</button></div>
  </form>
 </dialog>;
}
