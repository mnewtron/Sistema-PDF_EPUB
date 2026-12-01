import {useEffect,useRef} from 'react';
export function AboutDialog({close}:{close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const d=ref.current!;d.showModal();return()=>{if(d.open)d.close();};},[]);
 return <dialog ref={ref} className="library-dialog about-dialog" data-testid="about-dialog" aria-labelledby="about-title" onCancel={e=>{e.preventDefault();close();}}>
  <header><h2 id="about-title">Sobre o MarcialReader</h2><button type="button" className="button" data-testid="about-close" onClick={close} autoFocus>Fechar</button></header>
  <div className="about-brand"><img src="./brand/marcialreader.png" alt="" width="84" height="84"/><div><h3>MarcialReader</h3><p>Versão 0.9.0 · Revisão de código 1.32</p><span className="about-status">Local · Offline</span></div></div>
  <p>Seu espaço de leitura, estudo e documentos PDF e EPUB. Identidade visual original desenvolvida pelo responsável pelo projeto.</p>
  <dl className="about-details"><dt>Disponibilidade</dt><dd>Candidato privado · F10-05 (núcleo 0.9.0)</dd><dt>Privacidade</dt><dd>Dados locais e perfis separados por usuário.</dd><dt>Distribuição</dt><dd>Laboratório; não representa uma versão comercial homologada.</dd></dl>
 </dialog>;
}
