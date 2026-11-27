import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import ePub from 'epubjs';
import {FONT_MIN,FONT_MAX,FONT_SIZES,FONT_LABELS,normalizeFont,normalizeSize,createTypographyUpdater,createWheelPager,createWheelFontSizer,stepFontSize,type FontKey} from './reading-controls';
import {VIRTUAL_PAGE_CHARS,virtualPage,createToolbarShortcut,createTocShortcut} from './book-progress';
import {createPageKeys} from './page-keys';
import './tokens.css';
import './style.css';

type OpenResult={name:string,id:string,bytes:Uint8Array}|{error:string}|null;
declare global {interface Window {marcialEpub:{open:()=>Promise<OpenResult>}}}
type Theme='light'|'dark'; type Paper='light'|'sepia'|'dark';
type Toc={label:string,href:string,subitems?:Toc[]};
type Location={atEnd?:boolean,start?:{cfi?:string,href?:string,displayed?:{page:number,total:number}}};
// Contrato mínimo do adaptador experimental; não exporta tipos do motor ao domínio.
interface Reader {
  display:(target?:string)=>Promise<unknown>; prev:()=>Promise<unknown>; next:()=>Promise<unknown>; destroy:()=>void;
  resize:(w:number,h:number)=>void; on:(event:string,fn:(loc:Location)=>void)=>void;
  getContents:()=>{document:Document}[];
  hooks:{content:{register:(fn:(contents:{document:Document})=>void)=>void}};
  themes:{register:(name:string,rules:Record<string,Record<string,string>>)=>void;select:(name:string)=>void;fontSize:(size:string)=>void;override:(name:string,value:string,priority?:boolean)=>void};
}
interface BookLocations {generate:(chars:number)=>Promise<string[]>;load:(locations:string[])=>unknown;locationFromCfi:(cfi:string)=>number;length:()=>number}
interface Publication {locations:BookLocations;ready:Promise<unknown>;opened:Promise<unknown>;loaded:{navigation:Promise<{toc:Toc[]}>;metadata:Promise<{title?:string}>};renderTo:(el:HTMLElement,opts:Record<string,unknown>)=>Reader;destroy:()=>void;spine:{hooks:{content:{register:(fn:(doc:Document)=>void)=>void}}};}
const key='mr-epub-poc:';
function read(keyName:string){try{return localStorage.getItem(key+keyName)}catch{return null}}
function save(keyName:string,value:string){try{localStorage.setItem(key+keyName,value)}catch{/* preferência não persistiu */}}
function num(k:string,def:number,min:number,max:number){const s=read(k);const n=s===null?def:Number(s);return Number.isFinite(n)?Math.max(min,Math.min(max,n)):def}
function flatten(toc:Toc[],depth=0):{href:string,label:string,depth:number}[]{if(depth>8)return [];return toc.flatMap(t=>[{href:t.href,label:t.label||t.href,depth},...flatten(t.subitems||[],depth+1)]).slice(0,1000)}
function timeout<T>(promise:Promise<T>,ms=20000):Promise<T>{let t:ReturnType<typeof setTimeout>;return Promise.race([promise,new Promise<T>((_,reject)=>{t=setTimeout(()=>reject(new Error('Tempo de abertura excedido.')),ms)})]).finally(()=>clearTimeout(t))}
const papers:Record<Paper,{bg:string,fg:string}>={light:{bg:'#FFFFFF',fg:'#0F172A'},sepia:{bg:'#F4ECD8',fg:'#544331'},dark:{bg:'#172033',fg:'#E2E8F0'}};
// Redução de conteúdo ativo, adicional ao sandbox e CSP; não é sanitizador completo.
function removeActive(doc:Document){
  doc.querySelectorAll('script,iframe,frame,object,embed,form,meta[http-equiv],audio,video').forEach(n=>n.remove());
  doc.querySelectorAll('*').forEach(n=>{for(const a of Array.from(n.attributes)){if(/^on/i.test(a.name)||/^(action|formaction|srcdoc)$/i.test(a.name))n.removeAttribute(a.name);if(/^(href|src|xlink:href)$/i.test(a.name)&&/^\s*(javascript:|file:|https?:|ftp:|\/\/)/i.test(a.value))n.removeAttribute(a.name)}});
}
function App(){
 const [theme,setTheme]=useState<Theme>(read('ui')==='dark'?'dark':'light');
 const [paper,setPaper]=useState<Paper>(read('paper')==='dark'?'dark':read('paper')==='sepia'?'sepia':'light');
 const [font,setFont]=useState(()=>normalizeSize(read('font-pt'),read('font')));
 const [fontFamily,setFontFamily]=useState<FontKey>(()=>normalizeFont(read('font-family')));
 const [showToc,setShowToc]=useState(()=>read('show-toc')!=='false');
 const [showRibbon,setShowRibbon]=useState(()=>read('show-ribbon')!=='false');
 const [margin,setMargin]=useState(()=>num('margin',24,8,64));
 const [line,setLine]=useState(()=>num('line',1.6,1.2,2));
 const [title,setTitle]=useState('');const [file,setFile]=useState('');const [toc,setToc]=useState<ReturnType<typeof flatten>>([]);
 const [loc,setLoc]=useState<Location>({});const [indexStatus,setIndexStatus]=useState<'idle'|'pending'|'ready'|'unavailable'>('idle');const [error,setError]=useState('');const [busy,setBusy]=useState(false);const [loaded,setLoaded]=useState(false);
 const host=useRef<HTMLDivElement>(null);const pub=useRef<Publication|null>(null);const reader=useRef<Reader|null>(null);const working=useRef(false);const generation=useRef(0);
 // Serializa a indexação de livros, sem usar o spine que está sendo renderizado.
 const indexQueue=useRef<Promise<void>>(Promise.resolve());
 const shortcut=useRef(createToolbarShortcut(()=>setShowRibbon(v=>!v))).current;
 const tocShortcut=useRef(createTocShortcut(()=>setShowToc(v=>!v))).current;
 useEffect(()=>{shortcut.bind(window);tocShortcut.bind(window);return()=>{shortcut.unbind(window);tocShortcut.unbind(window)}},[shortcut,tocShortcut]);
 const prefs=useRef({paper,font,line,fontFamily});prefs.current={paper,font,line,fontFamily};
 const typography=useRef(createTypographyUpdater()).current;
 const navigateRef=useRef(navigate);navigateRef.current=navigate;
 const pageKeys=useRef(createPageKeys(direction=>void navigateRef.current(direction),()=>!!reader.current,()=>working.current)).current;
 useEffect(()=>{pageKeys.bind(window);return()=>pageKeys.unbind(window)},[pageKeys]);
 const pager=useRef(createWheelPager(direction=>void navigateRef.current(direction),()=>!!reader.current&&!working.current)).current;
 const fontWheel=useRef(createWheelFontSizer(direction=>setFont(v=>stepFontSize(v,direction)),()=>!!reader.current&&!working.current)).current;
 useEffect(()=>{const h=host.current;if(!h)return;pager.bind(h);fontWheel.bind(h);return()=>{pager.unbind(h);fontWheel.unbind(h)}},[pager,fontWheel]);
 useEffect(()=>{save('show-toc',String(showToc));save('show-ribbon',String(showRibbon))},[showToc,showRibbon]);
 useEffect(()=>{document.documentElement.dataset.theme=theme;save('ui',theme)},[theme]);
 function apply(r:Reader){const p=prefs.current;r.themes.select(`mr-paper-${p.paper}`);r.themes.override('font-size',`${p.font}pt`,true);r.themes.override('line-height',String(p.line),true);for(const c of r.getContents())typography(c.document,p.font,p.fontFamily)}
 useEffect(()=>{save('paper',paper);save('font-pt',String(font));save('font-family',fontFamily);save('line',String(line));if(reader.current)apply(reader.current)},[paper,font,line,fontFamily]);
 useEffect(()=>{save('margin',String(margin))},[margin]);
 useEffect(()=>{const h=host.current;if(!h)return;let timer:ReturnType<typeof setTimeout>;const observer=new ResizeObserver(()=>{clearTimeout(timer);timer=setTimeout(()=>{if(reader.current&&h.clientWidth>0&&h.clientHeight>0)reader.current.resize(h.clientWidth,h.clientHeight)},120)});observer.observe(h);return()=>{clearTimeout(timer);observer.disconnect()}},[]);
 function dispose(){setIndexStatus('idle');pager.reset();fontWheel.reset();generation.current++;const r=reader.current,b=pub.current;reader.current=null;pub.current=null;try{r?.destroy()}catch{}try{b?.destroy()}catch{}host.current?.replaceChildren()}
 function close(){if(working.current)return;dispose();setLoaded(false);setTitle('');setFile('');setToc([]);setLoc({});setError('')}
 // O EPUB.js carrega e descarrega seções durante generate(); instância separada evita
 // interferir no leitor visível. Uma tarefa por vez, sem aplicar resultados obsoletos.
 function indexBook(array:ArrayBuffer,b:Publication,g:number){
  setIndexStatus('pending');
  indexQueue.current=indexQueue.current.catch(()=>{}).then(async()=>{
   if(g!==generation.current||pub.current!==b)return;
   let source:Publication|null=null;
   try{
    source=ePub(array,{replacements:'blobUrl'}) as unknown as Publication;
    await timeout(Promise.all([source.opened,source.ready]));
    if(g!==generation.current||pub.current!==b)return;
    source.spine.hooks.content.register(removeActive);
    const locations=await source.locations.generate(VIRTUAL_PAGE_CHARS);
    if(g!==generation.current||pub.current!==b)return;
    if(!locations.length){setIndexStatus('unavailable');return}
    // Copiar antes de destruir a publicação auxiliar.
    b.locations.load(locations.slice());setIndexStatus('ready');
   }catch{if(g===generation.current&&pub.current===b)setIndexStatus('unavailable')}
   finally{try{source?.destroy()}catch{/* não interromper a leitura */}}
  });
 }
 async function open(){if(working.current)return;working.current=true;setBusy(true);setError('');let attempt=false;
  try{const result=await window.marcialEpub.open();if(!result)return;if('error'in result){setError(result.error);return}
   attempt=true;dispose();setLoaded(false);setTitle('');setFile('');setToc([]);setLoc({});const g=generation.current;
   const array=new Uint8Array(result.bytes).buffer;
   const b=ePub(array,{replacements:'blobUrl'}) as unknown as Publication;pub.current=b;
   // opened pode rejeitar separadamente; aguardar ambos evita rejeição não tratada.
   await timeout(Promise.all([b.opened,b.ready]));if(!host.current)throw new Error('Área de leitura indisponível.');
   b.spine.hooks.content.register(removeActive);
   const [nav,meta]=await timeout(Promise.all([b.loaded.navigation,b.loaded.metadata]));
   const r=b.renderTo(host.current,{width:host.current.clientWidth,height:host.current.clientHeight,flow:'paginated',spread:'none',allowScriptedContent:false,allowPopups:false});reader.current=r;
   // EPUB.js conserva as folhas de estilos já injetadas; somente a classe ativa deve aplicar cores.
   for(const [name,p] of Object.entries(papers)){
     const themeName=`mr-paper-${name}`;
     const scope=`body.${themeName}`;
     r.themes.register(themeName,{
       [scope]:{'background-color':p.bg+' !important','color':p.fg+' !important'},
       [ ['p','h1','h2','h3','h4','li'].map(tag=>`${scope} ${tag}`).join(', ') ]:{'color':p.fg+' !important'}
     });
   }
   // A roda sobre o iframe não propaga ao documento pai. Registrar em cada capítulo.
   r.hooks.content.register(contents=>{const p=prefs.current;typography(contents.document,p.font,p.fontFamily);pager.bind(contents.document);fontWheel.bind(contents.document);shortcut.bind(contents.document);tocShortcut.bind(contents.document);pageKeys.bind(contents.document)});
   apply(r);
   const saved=read('location:'+result.id);r.on('relocated',l=>{if(g!==generation.current)return;setLoc(l);if(l.start?.cfi)save('location:'+result.id,l.start.cfi)});
   try{await timeout(r.display(saved||undefined))}catch(e){if(!saved)throw e;await timeout(r.display())}
   setFile(result.name);setTitle(meta?.title||result.name);setToc(flatten(nav?.toc||[]));setLoaded(true);indexBook(array,b,g);
  }catch(e){if(attempt){dispose();setLoaded(false)}setError('Não foi possível abrir o livro. '+(e instanceof Error?e.message:'Verifique o formato do EPUB.'))}
  finally{working.current=false;setBusy(false)}
 }
 const openRef=useRef(open);openRef.current=open;
 useEffect(()=>{const handler=(e:KeyboardEvent)=>{if(e.ctrlKey&&e.key.toLowerCase()==='o'){e.preventDefault();void openRef.current()}};window.addEventListener('keydown',handler);return()=>window.removeEventListener('keydown',handler)},[]);
 async function navigate(kind:'next'|'prev'|'toc',href?:string){const r=reader.current;if(!r||working.current)return;working.current=true;setBusy(true);setError('');try{await timeout(kind==='next'?r.next():kind==='prev'?r.prev():r.display(href))}catch{setError('Não foi possível mudar a posição de leitura.')}finally{working.current=false;setBusy(false)}}
 let globalPage:ReturnType<typeof virtualPage>=null;
 if(indexStatus==='ready'&&pub.current&&loc.start?.cfi){try{const locations=pub.current.locations;globalPage=virtualPage(locations.locationFromCfi(loc.start.cfi),locations.length(),loc.atEnd===true)}catch{/* sem CFI mapeável */}}
 const page=loc.start?.displayed;const chapter=toc.find(t=>t.href.split('#')[0]===loc.start?.href?.split('#')[0])?.label;
 return <div className="app">
  <header className={showRibbon?'':'compact-header'}><div className="brand"><span className="mark">MR</span><div><strong>MarcialReader</strong><small>LEITURA MARCIAL · PROVA DE CONCEITO EPUB</small></div></div><div className="header-actions"><button aria-expanded={showToc} aria-controls="toc-panel" aria-keyshortcuts="F7" title="Ocultar ou mostrar sumário (F7)" onClick={()=>setShowToc(v=>!v)}>{showToc?'Ocultar sumário':'Mostrar sumário'} (F7)</button><button aria-expanded={showRibbon} aria-controls="reader-tools" aria-keyshortcuts="F8" title="Recolher ou mostrar ferramentas (F8)" onClick={()=>setShowRibbon(v=>!v)}>{showRibbon?'Recolher ferramentas':'Mostrar ferramentas'} (F8)</button><button onClick={()=>setTheme(theme==='light'?'dark':'light')}>{theme==='light'?'☾ Noturno':'☀ Azul Claro'}</button></div></header>
  <div className="ribbon" id="reader-tools" hidden={!showRibbon}><button className="primary" disabled={busy} onClick={()=>void open()}>Abrir EPUB</button><button disabled={!loaded||busy} onClick={close}>Fechar</button><span className="separator"/><button disabled={!loaded||busy} aria-keyshortcuts="ArrowUp" title="Página anterior (↑)" onClick={()=>void navigate('prev')}>Anterior</button><button disabled={!loaded||busy} aria-keyshortcuts="ArrowDown" title="Próxima página (↓)" onClick={()=>void navigate('next')}>Próxima</button><span className="separator"/><div className="font-controls"><label htmlFor="font-size" title="Ctrl + roda do mouse sobre o livro">Tamanho</label><button aria-label="Diminuir tamanho da fonte" disabled={font<=FONT_MIN} onClick={()=>setFont(v=>stepFontSize(v,-1))}>−</button><select id="font-size" value={font} onChange={e=>setFont(normalizeSize(e.target.value))}>{FONT_SIZES.map(n=><option key={n} value={n}>{n} pt</option>)}</select><button aria-label="Aumentar tamanho da fonte" disabled={font>=FONT_MAX} onClick={()=>setFont(v=>stepFontSize(v,1))}>+</button></div><label>Fonte <select value={fontFamily} onChange={e=>setFontFamily(normalizeFont(e.target.value))}>{Object.entries(FONT_LABELS).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><label>Papel <select value={paper} onChange={e=>setPaper(e.target.value as Paper)}><option value="light">Claro</option><option value="sepia">Sépia</option><option value="dark">Noturno</option></select></label><label>Margens <select value={margin} onChange={e=>setMargin(Number(e.target.value))}><option value={8}>Estreitas</option><option value={24}>Normais</option><option value={64}>Largas</option></select></label><label>Entrelinhas <select value={line} onChange={e=>setLine(Number(e.target.value))}><option value={1.2}>Compactas</option><option value={1.6}>Normais</option><option value={2}>Amplas</option></select></label></div>
  <main className={showToc?'':'toc-hidden'}><aside id="toc-panel" hidden={!showToc}><h2>SUMÁRIO</h2>{toc.length?toc.map((t,i)=><button className="toc" key={i} style={{paddingLeft:8+Math.min(t.depth,4)*10}} title={t.label} disabled={busy||!loaded} onClick={()=>void navigate('toc',t.href)}>{t.label}</button>):<p>Abra um livro EPUB para navegar pelo sumário.</p>}<hr/><p>Somente EPUB sem DRM, arquivos de teste. Nenhuma alteração no original.</p></aside>
  <section className="workspace"><div className="tab">{title||'Leitura de livros digitais'}</div>{error&&<div className="error" role="alert">{error}</div>}{busy&&!loaded&&<div className="message" role="status">Processando…</div>}
  <div className="reader" style={{padding:`12px ${margin}px`,background:papers[paper].bg}}><div ref={host} className="epub-host" style={{visibility:loaded||busy?'visible':'hidden'}}/>{!loaded&&!busy&&<div className="empty"><h1>Seu ambiente de leitura</h1><p>Abra um EPUB local para começar. Os temas de leitura são independentes do tema do aplicativo.</p><button className="primary" onClick={()=>void open()}>Abrir EPUB</button></div>}</div></section></main>
  <footer><span>{file||'Nenhum livro aberto'}</span>{!showRibbon&&<div className="footer-nav"><button disabled={!loaded||busy} aria-keyshortcuts="ArrowUp" title="Página anterior (↑)" onClick={()=>void navigate('prev')}>‹ Anterior</button><button disabled={!loaded||busy} aria-keyshortcuts="ArrowDown" title="Próxima página (↓)" onClick={()=>void navigate('next')}>Próxima ›</button></div>}<div className="reading-position"><span className="chapter-position" title={chapter||loc.start?.href}>{chapter||loc.start?.href||'Sem posição'}</span>{page&&<span>Seção: {page.page}/{page.total}</span>}{loaded&&<strong className="book-position" title="Página virtual de referência: blocos de aproximadamente 1024 caracteres; não corresponde ao número de telas ou páginas impressas.">{globalPage?`Livro: ${globalPage.page}/${globalPage.total} (virtual)`:indexStatus==='pending'?'Livro: calculando…':'Livro: posição indisponível'}</strong>}</div><span className="poc-version">PoC 0.0.2 · MR-017 · Offline</span></footer>
 </div>
}
createRoot(document.getElementById('root')!).render(<App/>);
