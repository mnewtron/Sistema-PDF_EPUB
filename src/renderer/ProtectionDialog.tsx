import React,{useEffect,useRef,useState} from 'react';
import type {ProtectionJob} from '../shared/contracts';
const labels={print:'Permitir impressão',copy:'Permitir cópia de texto',modify:'Permitir edição do conteúdo',annotate:'Permitir anotações'} as const;
export function ProtectionDialog({close}:{close:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),form=useRef<HTMLFormElement>(null);
 const [busy,setBusy]=useState(false),[status,setStatus]=useState('');
 useEffect(()=>{const d=dialog.current!;d.showModal();return()=>{form.current?.reset();if(d.open)d.close();};},[]);
 async function submit(e:React.FormEvent){
  e.preventDefault();if(busy||!form.current)return;
  const data=new FormData(form.current);
  const userPassword=String(data.get('userPassword')??''),ownerPassword=String(data.get('ownerPassword')??'');
  const job:ProtectionJob={userPassword,ownerPassword,userConfirmation:String(data.get('userConfirmation')??''),ownerConfirmation:String(data.get('ownerConfirmation')??''),permissions:{print:data.has('print'),copy:data.has('copy'),modify:data.has('modify'),annotate:data.has('annotate')}};
  if(userPassword!==job.userConfirmation||ownerPassword!==job.ownerConfirmation||userPassword===ownerPassword){setStatus('Confirme as senhas e use duas senhas distintas.');return;}
  form.current.reset();setBusy(true);setStatus('Preparando cópia protegida…');
  try{const r=await window.marcialReader.protectPdf(job);setStatus(r.ok?(r.value.canceled?'Salvamento cancelado.':'Cópia protegida salva: '+r.value.name):r.error);}catch{setStatus('Falha ao proteger a amostra.');}finally{setBusy(false);}
 }
 return <dialog ref={dialog} className="print-dialog" data-testid="protection-dialog" aria-labelledby="protection-title" onCancel={e=>{e.preventDefault();if(!busy)close();}}>
 <div className="print-head"><h2 id="protection-title">Proteger PDF · laboratório</h2></div>
 <form ref={form} onSubmit={submit} className="convert-settings">
 <p>AES-256 (R6), somente a amostra sintética de duas páginas. Nenhum documento pessoal ou aberto é processado.</p>
 <p>Use senhas fictícias distintas, de 12 a 64 caracteres ASCII. A senha de abertura permite leitura; a de proprietário administra permissões em leitores compatíveis. Não há recuperação de senha.</p>
 <fieldset disabled={busy}>
 {(['userPassword','userConfirmation','ownerPassword','ownerConfirmation'] as const).map((name,i)=><label key={name}>{['Senha de abertura','Confirmar abertura','Senha de proprietário','Confirmar proprietário'][i]} <input name={name} data-testid={'protect-'+name} type="password" autoComplete="off" minLength={12} maxLength={64} pattern="[ -~]{12,64}" required/></label>)}
 </fieldset>
 <fieldset disabled={busy}><legend>Permissões no arquivo de saída</legend>{Object.entries(labels).map(([k,v])=><label key={k}><input type="checkbox" name={k} data-testid={'protect-'+k}/> {v}</label>)}</fieldset>
 <p>Permissões dependem do leitor; não são barreira absoluta. MarcialReader mantém leitura visual conservadora para PDFs com senha. Senhas não são gravadas pelo aplicativo.</p>
 <p role="status" data-testid="protect-status">{status}</p>
 <div className="tool-group"><button className="primary" data-testid="protect-submit" disabled={busy} type="submit">Gerar cópia protegida</button><button className="button" data-testid="protect-close" type="button" disabled={busy} onClick={close}>Fechar</button></div>
 </form></dialog>;
}
