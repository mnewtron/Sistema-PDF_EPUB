import React,{useEffect,useRef} from 'react';
import {SHORTCUTS} from './accessibility';
export function KeyboardHelp({close}:{close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  const d=ref.current!;d.showModal();
  const handle=(e:KeyboardEvent)=>{
   if(e.isComposing)return;
   if(e.key==='Escape'||e.key==='F1'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)close();}
  };
  window.addEventListener('keydown',handle,true);
  return()=>{window.removeEventListener('keydown',handle,true);if(d.open)d.close();};
 },[]);
 return <dialog ref={ref} className="keyboard-help" data-testid="keyboard-help" aria-labelledby="keyboard-help-title" aria-describedby="keyboard-help-intro" onCancel={e=>{e.preventDefault();close();}}>
  <header><h2 id="keyboard-help-title">Ajuda de teclado</h2><button type="button" className="button" data-testid="help-close" onClick={close} aria-label="Fechar ajuda de teclado">Fechar</button></header>
  <p id="keyboard-help-intro">Ao iniciar, Tab revela o botão Ir para a área de leitura. Use Tab para navegar pelos controles ou F6 para mudar de região. Os atalhos não substituem os controles visíveis; os diálogos mantêm o foco na tarefa atual.</p>
  <dl>{SHORTCUTS.map(([keys,meaning])=><React.Fragment key={keys}><dt>{keys}</dt><dd>{meaning}</dd></React.Fragment>)}</dl>
  <p>Documentos digitalizados sem texto extraível precisam de OCR. A inserção e os desenhos livres de marcações ainda dependem de posicionamento com o mouse.</p>
 </dialog>;
}
