import React, {useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {getDocument, GlobalWorkerOptions, type PDFDocumentProxy, type RenderTask} from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import './tokens.css';
import './style.css';
GlobalWorkerOptions.workerSrc = workerUrl;
type OpenResult = null | {error:string} | {name:string;bytes:Uint8Array};
declare global { interface Window { marcial:{openPdf:()=>Promise<OpenResult>} } }
function initialTheme(){try{return localStorage.getItem('marcial-theme')==='dark'?'dark':'light'}catch{return 'light'}}
function App(){
 const [theme,setTheme]=useState(initialTheme); const [doc,setDoc]=useState<PDFDocumentProxy|null>(null);
 const [name,setName]=useState(''); const [page,setPage]=useState(1); const [zoom,setZoom]=useState(100);
 const [busy,setBusy]=useState(false); const [error,setError]=useState(''); const [info,setInfo]=useState('');
 const reader=useRef<HTMLDivElement>(null);
 const holder=useRef<HTMLDivElement>(null); const opening=useRef(false); const started=useRef(0);
 useEffect(()=>{document.documentElement.dataset.theme=theme;try{localStorage.setItem('marcial-theme',theme)}catch{}},[theme]);
 useEffect(()=>()=>{if(doc)void doc.loadingTask.destroy().catch(()=>{})},[doc]);
 async function open(){
   if(opening.current)return;opening.current=true;setBusy(true);setError('');
   let task:ReturnType<typeof getDocument>|undefined;
   try{const result=await window.marcial.openPdf();if(!result)return;if('error'in result){setError(result.error);return;}
     started.current=performance.now();
     const assets=new URL('/pdf-assets/',window.location.href).href;
     task=getDocument({data:new Uint8Array(result.bytes),cMapUrl:assets+'cmaps/',cMapPacked:true,standardFontDataUrl:assets+'standard_fonts/',wasmUrl:assets+'wasm/',iccUrl:assets+'iccs/',enableXfa:false});
     const next=await task.promise;setDoc(next);setName(result.name);setPage(1);setZoom(100);setInfo('');task=undefined;
   }catch{if(task)await task.destroy().catch(()=>{});setError('Não foi possível abrir o PDF. Use um arquivo de teste válido, sem senha.');}
   finally{opening.current=false;setBusy(false);}
 }
 useEffect(()=>{if(!doc||!holder.current)return; const target=holder.current;let cancelled=false;let task:RenderTask|undefined;
   target.replaceChildren();setInfo('Renderizando…');
   void (async()=>{try{const pdfPage=await doc.getPage(page);if(cancelled)return;
     const original=pdfPage.getViewport({scale:zoom/100});const scale=Math.min(1,Math.sqrt(8000000/(original.width*original.height)),8192/original.width,8192/original.height);
     const viewport=pdfPage.getViewport({scale:zoom/100*scale});const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.ceil(viewport.width));canvas.height=Math.max(1,Math.ceil(viewport.height));canvas.setAttribute('aria-label',`Página ${page}`);target.replaceChildren(canvas);
     task=pdfPage.render({canvas,viewport});await task.promise;if(!cancelled){const time=started.current?` · primeira página: ${Math.round(performance.now()-started.current)} ms (após leitura)` : '';started.current=0;setInfo(`Página renderizada${scale<1?' · resolução limitada':''}${time}`);}
   }catch{if(!cancelled){setError('Falha ao renderizar esta página.');setInfo('Falha de renderização');}}})();
   return()=>{cancelled=true;task?.cancel();target.replaceChildren();};
 },[doc,page,zoom]);
 // O evento nativo não passivo permite impedir o zoom da janela Chromium.
 useEffect(()=>{
   const target=reader.current;
   if(!doc||!target)return;
   const onWheel=(event:WheelEvent)=>{
     if(!event.ctrlKey)return;
     event.preventDefault();
     if(busy||event.deltaY===0)return;
     const step=event.deltaY<0?25:-25;
     setZoom(current=>Math.max(50,Math.min(200,current+step)));
   };
   target.addEventListener('wheel',onWheel,{passive:false});
   return()=>target.removeEventListener('wheel',onWheel);
 },[doc,busy]);
 useEffect(()=>{const fn=(e:KeyboardEvent)=>{if(e.ctrlKey&&e.key.toLowerCase()==='o'){e.preventDefault();void open();}};window.addEventListener('keydown',fn);return()=>window.removeEventListener('keydown',fn)},[]);
 function close(){setDoc(null);setName('');setInfo('');setError('');started.current=0;}
 return <div className="app"><header><div className="brand"><span className="mark" aria-hidden="true">MR</span><div><strong>MarcialReader</strong><small>LEITURA MARCIAL · PROVA DE CONCEITO 01/02</small></div></div><button onClick={()=>setTheme(theme==='light'?'dark':'light')}>{theme==='light'?'☾ Modo noturno':'☀ Azul Claro'}</button></header>
 <nav className="ribbon" aria-label="Ferramentas"><button className="primary" onClick={()=>void open()} disabled={busy}>Abrir PDF</button><button disabled={!doc||busy} onClick={close}>Fechar</button><span className="separator"/><button disabled={!doc||busy||page<=1} onClick={()=>setPage(p=>p-1)}>Anterior</button><button disabled={!doc||busy||page>=(doc?.numPages??0)} onClick={()=>setPage(p=>p+1)}>Próxima</button><button aria-label="Diminuir zoom" disabled={!doc||busy||zoom<=50} onClick={()=>setZoom(z=>z-25)}>−</button><span title="Ctrl + rolagem do mouse sobre o documento">{zoom}%</span><button aria-label="Aumentar zoom" disabled={!doc||busy||zoom>=200} onClick={()=>setZoom(z=>z+25)}>+</button></nav>
 <main><aside><h2>MEU ESPAÇO</h2><button className="side-action" onClick={()=>void open()} disabled={busy}>Abrir documento</button><p>PDF · leitura experimental</p><p>EPUB · próxima prova</p><p>Editor · investigação futura</p><hr/><p>Somente arquivos de teste.<br/>Nenhuma gravação no original.</p></aside><section className="workspace"><div className="tab">{name||'Início'}</div>{error&&<div role="alert" className="error">{error}</div>}{busy&&<p role="status" className="message">Abrindo PDF…</p>}{doc?<div className="reader" ref={reader}><div ref={holder}/></div>:<div className="welcome"><div className="welcome-card"><span className="eyebrow">SEU AMBIENTE DE LEITURA</span><h1>Bem-vindo ao MarcialReader!</h1><p>Primeiro experimento de leitura local de PDF.</p><button className="primary" disabled={busy} onClick={()=>void open()}>Abrir documento de teste</button><p className="muted">Identidade Azul Claro e modo noturno. EPUB, abas múltiplas e edição ainda não implementados.</p></div></div>}</section></main><footer><span>{doc?`Página ${page} de ${doc.numPages}`:'Nenhum documento aberto'}</span><span role="status">{info}</span><span>PoC 0.0.1 · MR-001 · Offline</span></footer></div>;
}
createRoot(document.getElementById('root')!).render(<App/>);
