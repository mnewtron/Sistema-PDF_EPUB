import React,{useEffect,useRef} from 'react';
export type PasswordPrompt={name:string;retry:boolean;sequence:number;finish:(value:string|null)=>void};
export function PdfPasswordDialog({prompt}:{prompt:PasswordPrompt}){
 const dialog=useRef<HTMLDialogElement>(null),field=useRef<HTMLInputElement>(null);
 useEffect(()=>{const d=dialog.current!;d.showModal();field.current?.focus();return()=>{if(field.current)field.current.value='';if(d.open)d.close();};},[prompt]);
 function finish(value:string|null){if(field.current)field.current.value='';prompt.finish(value);}
 return <dialog ref={dialog} className="print-dialog" data-testid="pdf-password-dialog" data-sequence={prompt.sequence} aria-labelledby="pdf-password-title" onCancel={e=>{e.preventDefault();finish(null);}}>
  <div className="print-head"><h2 id="pdf-password-title">PDF protegido por senha</h2></div>
  <form className="convert-settings" onSubmit={e=>{e.preventDefault();finish(field.current?.value??null);}}>
   <p>{prompt.name}</p>
   {prompt.retry?<p id="pdf-password-instruction" role="alert" data-testid="pdf-password-retry">Senha incorreta. Tente novamente.</p>:<p id="pdf-password-instruction">Informe a senha autorizada para abrir o documento.</p>}
   <label>Senha do PDF <input ref={field} data-testid="pdf-password-input" aria-describedby="pdf-password-instruction" aria-invalid={prompt.retry} type="password" autoComplete="off" maxLength={256} required /></label>
   <p>Senha usada apenas nesta abertura, sem salvamento de credenciais. Nesta etapa, PDFs que exigem senha são somente leitura.</p>
   <div className="tool-group"><button className="primary" data-testid="pdf-password-submit" type="submit">Abrir</button><button className="button" data-testid="pdf-password-cancel" type="button" onClick={()=>finish(null)}>Cancelar</button></div>
  </form>
 </dialog>;
}
