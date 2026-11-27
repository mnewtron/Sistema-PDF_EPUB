import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {getDocument, GlobalWorkerOptions, type PDFDocumentProxy} from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {activeTab, addTab, adjustTab, canOpen, closeTab, closeTabs, type TabCloseAction, emptyTabs, MAX_TABS, MAX_TOTAL_BYTES, selectTab} from './pdf-tabs';
import {startPageRender} from './pdf-render';
import {readPdfLayout, savePdfLayout, updatePdfLayout, handleLayoutShortcut, type LayoutAction} from './pdf-layout';
import './tokens.css';
import './style.css';
GlobalWorkerOptions.workerSrc = workerUrl;
type OpenResult = null | {error:string} | {files:{name:string;bytes:Uint8Array}[];errors:string[]};
declare global { interface Window { marcial:{openPdf:(slots:number,remainingBytes:number)=>Promise<OpenResult>} } }
function initialTheme(){try{return localStorage.getItem('marcial-theme')==='dark'?'dark':'light'}catch{return 'light'}}
function App(){
 const [theme,setTheme]=useState(initialTheme);
 const [layout,setLayout]=useState(()=>readPdfLayout());
 const [state,setState]=useState(()=>emptyTabs<PDFDocumentProxy>());
 const active=activeTab(state), id=active?.id, doc=active?.doc, page=active?.page??1, zoom=active?.zoom??100;
 const [busy,setBusy]=useState(false), [error,setError]=useState(''), [info,setInfo]=useState('');
 const reader=useRef<HTMLDivElement>(null), canvasRef=useRef<HTMLCanvasElement>(null), opening=useRef(false), nextId=useRef(1);
 const [menu,setMenu]=useState<{id:number;x:number;y:number}|null>(null);
 const menuRef=useRef<HTMLDivElement>(null), menuOrigin=useRef<HTMLElement|null>(null);
 const started=useRef(new Map<number,number>());
 const previous=useRef(state.tabs);
 useEffect(()=>{document.documentElement.dataset.theme=theme;try{localStorage.setItem('marcial-theme',theme)}catch{}},[theme]);
 // Os atalhos e os botões permanecem independentes das abas e do zoom.
 useEffect(()=>{savePdfLayout(layout);},[layout]);
 function toggleLayout(action:LayoutAction){setLayout(current=>updatePdfLayout(current,action));setMenu(null);}
 useEffect(()=>{
   const fn=(event:KeyboardEvent)=>handleLayoutShortcut(event,action=>{
     setLayout(current=>updatePdfLayout(current,action));setMenu(null);
   });
   window.addEventListener('keydown',fn);return()=>window.removeEventListener('keydown',fn);
 },[]);
 async function open(){
   if(opening.current)return;
   setMenu(null);
   if(!canOpen(state)){setError(`Limite experimental: ${MAX_TABS} abas ou ${MAX_TOTAL_BYTES/1024/1024} MiB em arquivos.`);return;}
   opening.current=true;setBusy(true);setError('');
   let current=state;
   const errors:string[]=[];
   let lastOpened:{id:number;time:number}|undefined;
   try{
     const remaining=MAX_TOTAL_BYTES-state.tabs.reduce((n,t)=>n+t.bytes,0);
     const result=await window.marcial.openPdf(MAX_TABS-state.tabs.length,remaining);if(!result)return;
     if('error'in result){setError(result.error);return;}
     errors.push(...result.errors);
     const assets=new URL('/pdf-assets/',window.location.href).href;
     for(const file of result.files){
       const bytes=file.bytes.byteLength;
       if(!canOpen(current,bytes)){errors.push(`${file.name}: limite de abas ou tamanho agregado atingido.`);continue;}
       let task:ReturnType<typeof getDocument>|undefined;
       try{
         const time=performance.now();
         task=getDocument({data:new Uint8Array(file.bytes),cMapUrl:assets+'cmaps/',cMapPacked:true,standardFontDataUrl:assets+'standard_fonts/',wasmUrl:assets+'wasm/',iccUrl:assets+'iccs/',enableXfa:false});
         const next=await task.promise;
         if(!Number.isSafeInteger(next.numPages)||next.numPages<1)throw new Error('PDF sem páginas válidas');
         const newId=nextId.current++;
         const updated=addTab(current,{id:newId,name:file.name,bytes,doc:next,pageCount:next.numPages});
         if(updated===current)throw new Error('Limite atingido');
         current=updated;lastOpened={id:newId,time};task=undefined;
       }catch{
         if(task)await task.destroy().catch(()=>{});
         errors.push(`${file.name}: não foi possível abrir o PDF. Utilize um arquivo de teste válido, sem senha.`);
       }
     }
   }catch{errors.push('Não foi possível concluir a abertura dos PDFs.');}
   finally{
     if(current!==state){
       if(lastOpened)started.current.set(lastOpened.id,lastOpened.time);
       setInfo('');setState(current);
     }
     if(errors.length)setError(errors.join(' | '));
     opening.current=false;setBusy(false);
   }
 }
 useEffect(()=>{if(reader.current){reader.current.scrollTop=0;reader.current.scrollLeft=0;}},[id]);
 useEffect(()=>{
   if(!doc||id===undefined||!canvasRef.current)return;
   setInfo('Renderizando…');
   const cancel=startPageRender(doc,page,zoom,canvasRef.current,
     limited=>{
       const start=started.current.get(id);
       const time=start!==undefined?` · primeira página: ${Math.round(performance.now()-start)} ms (após leitura)`:'';
       started.current.delete(id);
       setInfo(`Página renderizada${limited?' · resolução limitada':''}${time}`);
     },
     ()=>{
       started.current.delete(id);
       setError('Falha ao renderizar esta página.');
       setInfo('Falha de renderização');
     });
   return()=>{cancel();started.current.delete(id);};
 },[doc,id,page,zoom]);
 // Destruir apenas documentos removidos, depois da limpeza do render anterior.
 useEffect(()=>{
   for(const t of previous.current){if(!state.tabs.some(n=>n.id===t.id)){started.current.delete(t.id);void t.doc.loadingTask.destroy().catch(()=>{});}}
   previous.current=state.tabs;
 },[state.tabs]);
 useEffect(()=>()=>{for(const t of previous.current)void t.doc.loadingTask.destroy().catch(()=>{});},[]);
 useEffect(()=>{
   const target=reader.current;if(id===undefined||!target)return;
   const onWheel=(event:WheelEvent)=>{
     if(!event.ctrlKey)return;event.preventDefault();if(busy||opening.current||event.deltaY===0)return;
     const step=event.deltaY<0?25:-25;setState(s=>adjustTab(s,id,{zoomDelta:step}));
   };
   target.addEventListener('wheel',onWheel,{passive:false});return()=>target.removeEventListener('wheel',onWheel);
 },[id,busy]);
 // Reinstala a função com o estado atual para respeitar os limites de abas.
 useEffect(()=>{const fn=(e:KeyboardEvent)=>{if(e.ctrlKey&&e.key.toLowerCase()==='o'){e.preventDefault();if(!e.repeat)void open();}};window.addEventListener('keydown',fn);return()=>window.removeEventListener('keydown',fn)});
 // MR-015: menu da aba clicada, inclusive quando ela não é a ativa.
 function showMenu(tabId:number,x:number,y:number,origin:HTMLElement){
   if(opening.current||!state.tabs.some(t=>t.id===tabId))return;
   menuOrigin.current=origin;setMenu({id:tabId,x,y});
 }
 useLayoutEffect(()=>{
   if(!menu||!menuRef.current)return;
   const el=menuRef.current;
   // Evita que o menu ultrapasse as bordas da janela.
   el.style.left=`${Math.max(4,Math.min(menu.x,window.innerWidth-el.offsetWidth-4))}px`;
   el.style.top=`${Math.max(4,Math.min(menu.y,window.innerHeight-el.offsetHeight-4))}px`;
   el.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
 },[menu]);
 useEffect(()=>{
   if(!menu)return;
   const dismiss=()=>setMenu(null);
   const outside=(event:PointerEvent)=>{if(event.target instanceof Node&&!menuRef.current?.contains(event.target))dismiss();};
   window.addEventListener('pointerdown',outside,true);
   window.addEventListener('blur',dismiss);window.addEventListener('resize',dismiss);
   return()=>{window.removeEventListener('pointerdown',outside,true);window.removeEventListener('blur',dismiss);window.removeEventListener('resize',dismiss);};
 },[menu]);
 function menuKey(e:React.KeyboardEvent<HTMLDivElement>){
   if(e.key==='Escape'){e.preventDefault();setMenu(null);menuOrigin.current?.focus();return;}
   if(e.key==='Tab'){setMenu(null);return;}
   if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
   const buttons=Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')??[]);
   if(!buttons.length)return;e.preventDefault();
   const i=buttons.findIndex(b=>b===document.activeElement);
   const next=e.key==='Home'?0:e.key==='End'?buttons.length-1:e.key==='ArrowDown'?(i+1)%buttons.length:(i<0?buttons.length-1:(i-1+buttons.length)%buttons.length);
   buttons[next]?.focus();
 }
 function runMenu(action:TabCloseAction){
   if(!menu||opening.current)return;
   const targetId=menu.id;setMenu(null);
   const next=closeTabs(state,targetId,action);
   if(next.activeId!==state.activeId){setInfo('');setError('');}
   setState(s=>closeTabs(s,targetId,action));
   requestAnimationFrame(()=>{
     const target=next.activeId===null?document.querySelector<HTMLButtonElement>('.tab-add'):document.querySelector<HTMLButtonElement>(`[data-tab-id="${next.activeId}"] .tab-select`);
     target?.focus();
   });
 }
 function choose(tabId:number){if(opening.current||tabId===id)return;setError('');setInfo('');setState(s=>selectTab(s,tabId));}
 function close(tabId:number){if(opening.current)return;if(tabId===id){setError('');setInfo('');}setState(s=>closeTab(s,tabId));}
 function change(change:{pageDelta?:number;zoomDelta?:number}){if(id!==undefined&&!opening.current)setState(s=>adjustTab(s,id,change));}
 const openDisabled=busy||!canOpen(state);
 return <div className={`app pdf-layout${layout.showTools?'':' pdf-tools-hidden'}${layout.compactTools?' pdf-tools-compact':''}`}><header id="pdf-header" hidden={!layout.showTools}><div className="brand"><span className="mark" aria-hidden="true">MR</span><div><strong>MarcialReader</strong><small>LEITURA MARCIAL · PROVA DE CONCEITO 01/02</small></div></div><div className="header-actions"><button onClick={()=>toggleLayout('compact')} aria-pressed={layout.compactTools} title={layout.compactTools?'Restaurar tamanho normal das barras':'Compactar cabeçalho e barra de ferramentas'}>{layout.compactTools?'Expandir':'Compactar'}</button><button onClick={()=>setTheme(theme==='light'?'dark':'light')}>{theme==='light'?'☾ Modo noturno':'☀ Azul Claro'}</button></div></header>
 <nav id="pdf-ribbon" className="ribbon" aria-label="Ferramentas" hidden={!layout.showTools}><button className="primary" onClick={()=>void open()} disabled={openDisabled}>Abrir PDF</button><button disabled={id===undefined||busy} onClick={()=>{if(id!==undefined)close(id)}}>Fechar</button><span className="separator"/><button disabled={!doc||busy||page<=1} onClick={()=>change({pageDelta:-1})}>Anterior</button><button disabled={!doc||busy||page>=(doc?.numPages??0)} onClick={()=>change({pageDelta:1})}>Próxima</button><button aria-label="Diminuir zoom" disabled={!doc||busy||zoom<=50} onClick={()=>change({zoomDelta:-25})}>−</button><span title="Ctrl + rolagem do mouse sobre o documento">{zoom}%</span><button aria-label="Aumentar zoom" disabled={!doc||busy||zoom>=200} onClick={()=>change({zoomDelta:25})}>+</button></nav>
 <main className={layout.showSidebar?'':'pdf-sidebar-hidden'}><aside id="pdf-sidebar" hidden={!layout.showSidebar}><h2>MEU ESPAÇO</h2><button className="side-action" onClick={()=>void open()} disabled={openDisabled}>Abrir documento</button><p>PDF · leitura experimental</p><p>Abas abertas: {state.tabs.length}/{MAX_TABS}</p><p>EPUB · prova separada</p><p>Editor · prova separada</p><hr/><p>Somente arquivos de teste.<br/>Nenhuma gravação no original.</p></aside><section className="workspace"><div className="workspace-top"><div className="tabstrip" aria-label="Documentos abertos">{state.tabs.length===0&&<span className="tab-empty">Início</span>}{state.tabs.map(t=><div key={t.id} data-tab-id={t.id} onContextMenu={e=>{e.preventDefault();showMenu(t.id,e.clientX,e.clientY,e.currentTarget.querySelector<HTMLButtonElement>('.tab-select')??e.currentTarget);}} onKeyDown={e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();const r=e.currentTarget.getBoundingClientRect();showMenu(t.id,r.left,r.bottom,e.currentTarget.querySelector<HTMLButtonElement>('.tab-select')??e.currentTarget);}}} className={`pdf-tab${t.id===id?' active':''}`}><button className="tab-select" title={t.name} aria-pressed={t.id===id} disabled={busy} onClick={()=>choose(t.id)}>{t.name}</button><button className="tab-close" aria-label={`Fechar ${t.name}`} title="Fechar aba" disabled={busy} onClick={()=>close(t.id)}>×</button></div>)}<button className="tab-add" disabled={openDisabled} title="Abrir novo PDF (Ctrl+O)" aria-label="Abrir novo PDF" onClick={()=>void open()}>+</button></div><div className="layout-controls" aria-label="Visualização"><button className="layout-toggle" aria-controls="pdf-sidebar" aria-expanded={layout.showSidebar} aria-label={layout.showSidebar?'Recolher Meu Espaço (F7)':'Mostrar Meu Espaço (F7)'} title={layout.showSidebar?'Recolher Meu Espaço (F7)':'Mostrar Meu Espaço (F7)'} onClick={()=>toggleLayout('sidebar')}><span aria-hidden="true">◧</span> F7</button><button className="layout-toggle" aria-controls="pdf-header pdf-ribbon" aria-expanded={layout.showTools} aria-label={layout.showTools?'Ocultar barras superiores (F8)':'Mostrar barras superiores (F8)'} title={layout.showTools?'Ocultar barras superiores (F8)':'Mostrar barras superiores (F8)'} onClick={()=>toggleLayout('tools')}><span aria-hidden="true">▤</span> F8</button></div></div>{error&&<div role="alert" className="error">{error}</div>}{busy&&<p role="status" className="message">Abrindo PDFs…</p>}{doc?<div key="pdf-reader" className="reader" ref={reader}><div><canvas key={`${id}:${page}:${zoom}`} ref={canvasRef} aria-label={`Página ${page}`}/></div></div>:<div key="welcome" className="welcome"><div className="welcome-card"><span className="eyebrow">SEU AMBIENTE DE LEITURA</span><h1>Bem-vindo ao MarcialReader!</h1><p>Experimento de leitura local de PDF com múltiplas abas.</p><button className="primary" disabled={openDisabled} onClick={()=>void open()}>Abrir documento de teste</button><p className="muted">Identidade Azul Claro e modo noturno. Até cinco abas e 150 MiB de arquivos abertos no total.</p></div></div>}</section></main><footer><div className="footer-page">{!layout.showTools&&doc&&<button className="footer-nav" aria-label="Página anterior" title="Página anterior" disabled={busy||page<=1} onClick={()=>change({pageDelta:-1})}>‹</button>}<span>{doc?`Página ${page} de ${doc.numPages}`:'Nenhum documento aberto'}</span>{!layout.showTools&&doc&&<button className="footer-nav" aria-label="Próxima página" title="Próxima página" disabled={busy||page>=doc.numPages} onClick={()=>change({pageDelta:1})}>›</button>}</div><span role="status">{info}</span><span>PoC 0.0.1 · MR-019 · Offline</span></footer>{menu&&state.tabs.some(t=>t.id===menu.id)&&<div className="tab-context-menu" ref={menuRef} role="menu" aria-label="Opções da aba" onKeyDown={menuKey} onContextMenu={e=>e.preventDefault()}>
 <button role="menuitem" onClick={()=>runMenu('one')}>Fechar esta aba</button>
 <button role="menuitem" disabled={state.tabs.length<=1} onClick={()=>runMenu('others')}>Fechar outras abas</button>
 <div role="separator" className="context-divider"/>
 <button role="menuitem" onClick={()=>runMenu('all')}>Fechar todas as abas</button>
 </div>}</div>;
}
// MR-018B: recuperação para exceções da árvore React, sem desligar o sandbox.
class ReaderErrorBoundary extends React.Component<React.PropsWithChildren, {failed:boolean}> {
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 componentDidCatch(error:Error){console.error('MR019 React:', error.name, error.message);}
 render(){
   if(this.state.failed)return <main style={{display:'block',padding:'32px'}} role="alert">
     <h1>Não foi possível exibir o leitor PDF</h1>
     <p>Ocorreu uma falha na interface. Os arquivos originais não foram alterados.</p>
     <p>Reiniciar o leitor fechará as abas desta sessão. Preserve o relatório de diagnóstico.</p>
     <button className="primary" onClick={()=>window.location.reload()}>Reiniciar leitor</button>
   </main>;
   return this.props.children;
 }
}
createRoot(document.getElementById('root')!).render(<ReaderErrorBoundary><App/></ReaderErrorBoundary>);
