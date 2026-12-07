import {useEffect,useRef} from 'react';
export function AboutDialog({close,labMode=false,onToggleLab}:{close:()=>void;labMode?:boolean;onToggleLab?:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const d=ref.current!;d.showModal();return()=>{if(d.open)d.close();};},[]);
 return <dialog ref={ref} className="library-dialog about-dialog" data-testid="about-dialog" aria-labelledby="about-title" onCancel={e=>{e.preventDefault();close();}}>
  <header><h2 id="about-title">Sobre o MarcialReader</h2><button type="button" className="button" data-testid="about-close" onClick={close} autoFocus>Fechar</button></header>
  <div className="about-brand"><img src="./brand/marcialreader.png" alt="" width="84" height="84"/><div><h3>MarcialReader</h3><p>Versão 1.0.0</p><span className="about-status">Local · Offline</span></div></div>
  <p>Seu espaço de leitura, estudo e documentos PDF e EPUB. Identidade visual original desenvolvida pelo responsável pelo projeto.</p>
  <dl className="about-details"><dt>Licença</dt><dd>Apache License 2.0 (distribuição pública gratuita)</dd><dt>Privacidade</dt><dd>100% offline por padrão, sem telemetria e com perfis locais por usuário.</dd><dt>Terceiros</dt><dd>Componentes open-source listados em THIRD_PARTY_NOTICES.md.</dd></dl>
  {onToggleLab&&<div className="about-lab-toggle"><button type="button" className="button" data-testid="about-lab-toggle" aria-pressed={labMode} onClick={onToggleLab}>{labMode?'Ocultar diagnóstico técnico (laboratório)':'Exibir diagnóstico técnico (laboratório)'}</button></div>}
 </dialog>;
}
