import React,{useState,useEffect,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {PREF_KEY,readPreferences,toggle,shortcut,escapeAction,newWorkspace,addArea,selectArea,closeArea,closeOthers,closeAll,MAX_AREAS,addPdfArea,updatePdfArea,addEpubArea,updateEpubArea,pdfViewPreference,type PdfState} from './shell-model';
import type {PDFDocumentProxy} from 'pdfjs-dist';
import type {EpubBook} from '../modules/epub/epub-engine';
import type {EpubReadingState} from '../modules/epub/epub-model';
import {readingState} from '../modules/epub/epub-model';
import {Notebook} from '../modules/pdf/Notebook';
import type {NotebookRow} from '../shared/contracts';
import type {SearchHighlight} from '../modules/pdf/search-model';
import {PdfPasswordDialog,type PasswordPrompt} from './PdfPasswordDialog';
import {pdfAccess} from '../modules/pdf/access-policy';
import {SearchPanel} from '../modules/pdf/SearchPanel';
import type {Toggle} from './shell-model';
import type {PreferencesBridge} from '../shared/contracts';
import {cycleIndex,keyboardAction,focusZone,modalOpen,restoreFocus,focusReadingArea,returnFocus} from './accessibility';
import {KeyboardHelp} from './KeyboardHelp';
import {ReadingHistory} from './ReadingHistory';
import type {ReadingEntry} from '../shared/contracts';
import {CompareDialog} from './CompareDialog';
import {EpubEditorDialog} from './EpubEditorDialog';
import type {Source as CompareSource} from '../modules/pdf/compare-engine';
import {StructureLabDialog} from './StructureLabDialog';
import {OcrPdfDialog} from './OcrPdfDialog';
import {OcrPreprocessDialog} from './OcrPreprocessDialog';
import {OcrBatchDialog} from './OcrBatchDialog';
import {pdfIndexSource,epubIndexSource} from './ai-index-sources';
import type {IndexSource} from './ai-index';
import {AiLocalDialog} from './AiLocalDialog';
import {PipelineDialog} from './PipelineDialog';
import {FormLabDialog} from './FormLabDialog';
import {SignatureValidationDialog} from './SignatureValidationDialog';
import {SignatureDialog} from './SignatureDialog';
import {SanitizationDialog} from './SanitizationDialog';
import {ProtectionDialog} from './ProtectionDialog';
import {OfficeImportDialog} from './OfficeImportDialog';
import {OcrLabDialog} from './OcrLabDialog';
import {EditorLabDialog} from './EditorLabDialog';
import {CreatePdfDialog} from './CreatePdfDialog';
import {ImagePdfDialog} from './ImagePdfDialog';
import {LibraryDialog} from './LibraryDialog';
import {pdfLibraryMetadata,EMPTY_METADATA} from './library-metadata';
import './tokens.css';
import './style.css';
import './branding.css';
import {AboutDialog} from './AboutDialog';

type Glyph = 'help'|'home'|'folder'|'book'|'pdf'|'moon'|'sun'|'panel'|'toolbar'|'plus'|'close'|'check'|'chevron'|'layout'|'sliders'|'edit'|'offline'|'print';
const glyphs:Record<Glyph,React.ReactNode> = {
  help:<><circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3c-1 1-1 1-1 3m0 2h.01"/></>,
  home:<><path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/></>,
  folder:<path d="M3 6h7l2 2h9v12H3z"/>,
  book:<><path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1z"/><path d="M12 5v15"/></>,
  pdf:<><path d="M6 3h8l4 4v14H6zM14 3v5h4"/><path d="M9 13h6M9 16h6"/></>,
  moon:<path d="M20 15a8.5 8.5 0 0 1-11-11A9 9 0 1 0 20 15z"/>,
  sun:<><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/></>,
  panel:<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></>,
  toolbar:<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18"/></>,
  plus:<path d="M12 5v14M5 12h14"/>,close:<path d="m6 6 12 12M18 6 6 18"/>,
  check:<path d="m5 12 4 4L19 6"/>,chevron:<path d="m9 5 7 7-7 7"/>,
  layout:<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11"/></>,
  sliders:<><path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="10" cy="17" r="2"/></>,
  edit:<><path d="m5 16 12-12 3 3L8 19l-4 1zM15 6l3 3"/></>,
  print:<><path d="M7 8V3h10v5M7 17H4V8h16v9h-3M7 14h10v7H7z"/><path d="M16 11h1"/></>,
  offline:<><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></>
};
function Icon({name}:{name:Glyph}){return <svg className="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{glyphs[name]}</svg>;}
function Tool({icon,label,action,disabled=false,pressed,id,hint}:{icon:Glyph,label:string,action?:()=>void,disabled?:boolean,pressed?:boolean,id?:string,hint?:string}){
  return <button type="button" data-testid={id} className="tool" title={hint??label} disabled={disabled} aria-pressed={pressed} onClick={action}><Icon name={icon}/><span>{label}</span></button>;
}
const ribbons=['Arquivo','Leitura','Exibir','Ferramentas'] as const;
type Ribbon=typeof ribbons[number];
type Context={id:number;left:number};
function App(){
  const [prefs,setPrefs]=useState(()=>{try{return readPreferences(localStorage.getItem(PREF_KEY));}catch{return readPreferences(null);}});
  const [ready,setReady]=useState(false);
  const [createPdfOpen,setCreatePdfOpen]=useState<false|'blank'|'images'>(false);const createPdfOrigin=useRef<HTMLElement|null>(null);
  function showCreatePdf(){createPdfOrigin.current=document.activeElement as HTMLElement;setCreatePdfOpen('blank');}
  function showImagePdf(){createPdfOrigin.current=document.activeElement as HTMLElement;setCreatePdfOpen('images');}
  function closeCreatePdf(){setCreatePdfOpen(false);returnFocus(createPdfOrigin.current);}
  const [compareTarget,setCompareTarget]=useState<CompareSource[]|null>(null),[epubEditorOpen,setEpubEditorOpen]=useState(false);
  const professionalOrigin=useRef<HTMLElement|null>(null);
  function showCompare(){professionalOrigin.current=document.activeElement as HTMLElement;const sources=new Map<string,CompareSource>();for(const area of workspaceRef.current.areas){if(area.pdf){const doc=pdfs.current.get(area.pdf.key);if(doc&&pdfAccess(doc).verified&&!pdfAccess(doc).passwordRequired)sources.set(area.pdf.key,{key:area.pdf.key,title:area.title,doc});}}setCompareTarget([...sources.values()]);}
  function showEpubEditor(){professionalOrigin.current=document.activeElement as HTMLElement;setEpubEditorOpen(true);}
  function closeProfessional(){setCompareTarget(null);setEpubEditorOpen(false);returnFocus(professionalOrigin.current);}
  const [structureOpen,setStructureOpen]=useState(false);const structureOrigin=useRef<HTMLElement|null>(null);
  function showStructure(){structureOrigin.current=document.activeElement as HTMLElement;setStructureOpen(true);}
  function closeStructure(){setStructureOpen(false);returnFocus(structureOrigin.current);}
  const [editorLabOpen,setEditorLabOpen]=useState(false);const editorLabOrigin=useRef<HTMLElement|null>(null);
  function showEditorLab(){editorLabOrigin.current=document.activeElement as HTMLElement;setEditorLabOpen(true);}
  function closeEditorLab(){setEditorLabOpen(false);returnFocus(editorLabOrigin.current);}
  const [ocrOpen,setOcrOpen]=useState(false);const ocrOrigin=useRef<HTMLElement|null>(null);
  function showOcr(){ocrOrigin.current=document.activeElement as HTMLElement;setOcrOpen(true);}
  function closeOcr(){setOcrOpen(false);returnFocus(ocrOrigin.current);}
  const [ocrPdfOpen,setOcrPdfOpen]=useState(false);const ocrPdfOrigin=useRef<HTMLElement|null>(null);
  function showOcrPdf(){ocrPdfOrigin.current=document.activeElement as HTMLElement;setOcrPdfOpen(true);}
  function closeOcrPdf(){setOcrPdfOpen(false);returnFocus(ocrPdfOrigin.current);}
  const [ocrPrepOpen,setOcrPrepOpen]=useState(false);const ocrPrepOrigin=useRef<HTMLElement|null>(null);
  function showOcrPrep(){ocrPrepOrigin.current=document.activeElement as HTMLElement;setOcrPrepOpen(true);}
  function closeOcrPrep(){setOcrPrepOpen(false);returnFocus(ocrPrepOrigin.current);}
  const [aiOpen,setAiOpen]=useState(false),aiOrigin=useRef<HTMLElement|null>(null);
  function indexSources():IndexSource[]{const out:IndexSource[]=[];for(const area of workspace.areas){if(area.pdf){const id=area.pdf.key,doc=pdfs.current.get(id);if(doc)out.push(pdfIndexSource(id,area.title,doc,()=>pdfs.current.get(id)===doc));}else if(area.epub){const id=area.epub.key,book=epubs.current.get(id);if(book)out.push(epubIndexSource(id,area.title,book,()=>epubs.current.get(id)===book));}}return out;}
  function showAi(){aiOrigin.current=document.activeElement as HTMLElement;setAiOpen(true);}
  function closeAi(){setAiOpen(false);returnFocus(aiOrigin.current);}
  const [pipelineOpen,setPipelineOpen]=useState(false),pipelineOrigin=useRef<HTMLElement|null>(null);
  function showPipeline(){pipelineOrigin.current=document.activeElement as HTMLElement;setPipelineOpen(true);}
  function closePipeline(){setPipelineOpen(false);returnFocus(pipelineOrigin.current);}
  const [formLabOpen,setFormLabOpen]=useState(false),formLabOrigin=useRef<HTMLElement|null>(null);
  function showFormLab(){formLabOrigin.current=document.activeElement as HTMLElement;setFormLabOpen(true);}
  function closeFormLab(){setFormLabOpen(false);returnFocus(formLabOrigin.current);}
  const [signatureValidationOpen,setSignatureValidationOpen]=useState(false),signatureValidationOrigin=useRef<HTMLElement|null>(null);
  function showSignatureValidation(){signatureValidationOrigin.current=document.activeElement as HTMLElement;setSignatureValidationOpen(true);}
  function closeSignatureValidation(){setSignatureValidationOpen(false);returnFocus(signatureValidationOrigin.current);}
  const [signatureOpen,setSignatureOpen]=useState(false),signatureOrigin=useRef<HTMLElement|null>(null);
  function showSignature(){signatureOrigin.current=document.activeElement as HTMLElement;setSignatureOpen(true);}
  function closeSignature(){setSignatureOpen(false);returnFocus(signatureOrigin.current);}
  const [sanitizationOpen,setSanitizationOpen]=useState(false),sanitizationOrigin=useRef<HTMLElement|null>(null);
  function showSanitization(){sanitizationOrigin.current=document.activeElement as HTMLElement;setSanitizationOpen(true);}
  function closeSanitization(){setSanitizationOpen(false);returnFocus(sanitizationOrigin.current);}
  const [protectionOpen,setProtectionOpen]=useState(false),protectionOrigin=useRef<HTMLElement|null>(null);
  function showProtection(){protectionOrigin.current=document.activeElement as HTMLElement;setProtectionOpen(true);}
  function closeProtection(){setProtectionOpen(false);returnFocus(protectionOrigin.current);}
  const [officeOpen,setOfficeOpen]=useState(false),officeOrigin=useRef<HTMLElement|null>(null);
  function showOffice(){officeOrigin.current=document.activeElement as HTMLElement;setOfficeOpen(true);}
  function closeOffice(){setOfficeOpen(false);returnFocus(officeOrigin.current);}
  const [ocrBatchOpen,setOcrBatchOpen]=useState(false);const ocrBatchOrigin=useRef<HTMLElement|null>(null);
  function showOcrBatch(){ocrBatchOrigin.current=document.activeElement as HTMLElement;setOcrBatchOpen(true);}
  function closeOcrBatch(){setOcrBatchOpen(false);returnFocus(ocrBatchOrigin.current);}
  const [backupBusy,setBackupBusy]=useState(false);const backupRef=useRef(false);
  const [libraryOpen,setLibraryOpen]=useState(false);const libraryOrigin=useRef<HTMLElement|null>(null);
  const [aboutOpen,setAboutOpen]=useState(false);const aboutOrigin=useRef<HTMLElement|null>(null);
  const [labMode,setLabMode]=useState(false);
  function showAbout(){aboutOrigin.current=document.activeElement as HTMLElement;setContext(null);setAboutOpen(true);}
  function closeAbout(){setAboutOpen(false);returnFocus(aboutOrigin.current);}
  const [helpOpen,setHelpOpen]=useState(false);const helpOrigin=useRef<HTMLElement|null>(null);
  const [dbReady,setDbReady]=useState(false);
  const [workspace,setWorkspace]=useState(newWorkspace);
  const epubs=useRef(new Map<string,EpubBook>());
  const pdfs=useRef(new Map<string,PDFDocumentProxy>());
  const pdfModule=useRef<typeof import('../modules/pdf/pdf-module')|null>(null);
  const epubModule=useRef<typeof import('../modules/epub/epub-module')|null>(null);
  const [notebookOpen,setNotebookOpen]=useState(false),[initialNotebookDoc,setInitialNotebookDoc]=useState<string|null>(null),[notebookTarget,setNotebookTarget]=useState<{key:string;mark:string;seq:number}|null>(null),[savingPdf,setSavingPdf]=useState(false);
  const savingPdfRef=useRef(false);
  const [organizerTarget,setOrganizerTarget]=useState<{id:string;title:string;doc:PDFDocumentProxy;others:{title:string;doc:PDFDocumentProxy}[]}|null>(null);
  const [processingTarget,setProcessingTarget]=useState<{id:string;title:string;doc:PDFDocumentProxy;page:number}|null>(null);
  const [convertTarget,setConvertTarget]=useState<{id:string;title:string;page:number;doc:PDFDocumentProxy}|null>(null);
  const convertOrigin=useRef<HTMLElement|null>(null);
  const [printTarget,setPrintTarget]=useState<{id:string;title:string;page:number;doc:PDFDocumentProxy}|null>(null);
  const [opening,setOpening]=useState(false),[notice,setNotice]=useState(''),[searchOpen,setSearchOpen]=useState(false),[highlight,setHighlight]=useState<SearchHighlight|null>(null);
  const openingRef=useRef(false);
  const openAbort=useRef<AbortController|null>(null);
  function cancelOpening(){const controller=openAbort.current;if(controller&&!controller.signal.aborted){controller.abort();void window.marcialReader.cancelOpen().catch(()=>{});}}
  const passwordSequence=useRef(0);
  const [passwordPrompt,setPasswordPrompt]=useState<PasswordPrompt|null>(null);
  function askPassword(name:string,retry:boolean,signal:AbortSignal){
    return new Promise<string|null>(resolve=>{
      if(signal.aborted){resolve(null);return;}
      let done=false;
      const finish=(value:string|null)=>{if(done)return;done=true;signal.removeEventListener('abort',abort);setPasswordPrompt(p=>p?.finish===finish?null:p);resolve(value);};
      const abort=()=>finish(null);
      signal.addEventListener('abort',abort,{once:true});setPasswordPrompt({name,retry,finish,sequence:++passwordSequence.current});
    });
  }
  const [dragging,setDragging]=useState(false);
  const [fullscreen,setFullscreen]=useState(false);
  const fullscreenRef=useRef(false);fullscreenRef.current=fullscreen;
  const dirtyPdfs=useRef(new Set<string>());
  const [confirmClose,setConfirmClose]=useState<{id:number;title:string;pdfKey:string}|null>(null);
  const confirmCloseRef=useRef<HTMLDialogElement>(null);
  const [pdfEpubView,setPdfEpubView]=useState<{key:string;title:string;book:EpubBook;state:EpubReadingState}|null>(null);
  const [pdfEpubLoading,setPdfEpubLoading]=useState(false);
  const pdfEpubAbort=useRef<AbortController|null>(null);
  const [bgTask,setBgTask]=useState<{kind:'convert-epub'|'read-as-epub';pdfId:string;title:string;done:number;total:number;phase:'running'|'ready'|'saving'|'error';message:string;sections?:import('../shared/contracts').EpubExportSection[]}|null>(null);
  const bgAbort=useRef<AbortController|null>(null);
  function cancelBgTask(){
    bgAbort.current?.abort();bgAbort.current=null;
    pdfEpubAbort.current?.abort();pdfEpubAbort.current=null;
    setPdfEpubLoading(false);
    setBgTask(null);
  }
  async function startBackgroundEpubConvert(pdfId:string,title:string,doc:PDFDocumentProxy,pages:number[]){
    bgAbort.current?.abort();
    const ctrl=new AbortController();bgAbort.current=ctrl;
    setBgTask({kind:'convert-epub',pdfId,title,done:0,total:pages.length,phase:'running',message:'Convertendo «'+title+'» para EPUB em segundo plano…'});
    try{
      const {prepareEpubSections}=await import('../modules/pdf/conversion-render');
      const sections=await prepareEpubSections(doc,pages,ctrl.signal,done=>{
        if(!ctrl.signal.aborted)setBgTask(prev=>prev&&prev.kind==='convert-epub'?{...prev,done}:prev);
      },title);
      if(ctrl.signal.aborted)return;
      setBgTask({kind:'convert-epub',pdfId,title,done:pages.length,total:pages.length,phase:'ready',message:'EPUB de «'+title+'» pronto ('+sections.length+' capítulo(s)). Clique em Salvar EPUB.',sections});
    }catch(e){
      if(ctrl.signal.aborted)return;
      setBgTask({kind:'convert-epub',pdfId,title,done:0,total:pages.length,phase:'error',message:e instanceof Error?e.message:'Falha na conversão EPUB.'});
    }finally{
      if(bgAbort.current===ctrl)bgAbort.current=null;
    }
  }
  async function saveBackgroundEpub(){
    if(!bgTask||bgTask.kind!=='convert-epub'||bgTask.phase!=='ready'||!bgTask.sections)return;
    const {pdfId,title,sections}=bgTask;
    setBgTask(prev=>prev?{...prev,phase:'saving',message:'Escolha onde salvar o arquivo EPUB…'}:null);
    try{
      const r=await window.marcialReader.officeExport(pdfId,{format:'epub',title,sections});
      if(!r.ok)throw Error(r.error);
      if(r.value.canceled){
        setBgTask(prev=>prev?{...prev,phase:'ready',message:'Salvamento cancelado. O EPUB continua pronto para salvar.'}:null);
        return;
      }
      setNotice('EPUB salvo: '+r.value.name+' · original preservado.');
      setBgTask(null);
    }catch(e){
      setBgTask(prev=>prev?{...prev,phase:'error',message:e instanceof Error?e.message:'Falha ao salvar EPUB.'}:null);
    }
  }
  const EPUB_STYLE_KEY='mr.epub.style.v1';
  function readSavedEpubStyle():Partial<EpubReadingState>{
    try{const raw=localStorage.getItem(EPUB_STYLE_KEY);return raw?JSON.parse(raw) as Partial<EpubReadingState>:{};}catch{return {};}
  }
  function writeSavedEpubStyle(state:EpubReadingState){
    try{localStorage.setItem(EPUB_STYLE_KEY,JSON.stringify({font:state.font,family:state.family,paper:state.paper,margin:state.margin,line:state.line,toc:state.toc}));}catch{}
  }
  function closePdfEpubView(){
    pdfEpubAbort.current?.abort();pdfEpubAbort.current=null;setPdfEpubLoading(false);
    setPdfEpubView(prev=>{prev?.book.dispose();return null;});
  }
  async function openPdfAsEpub(areaId:number){
    const area=workspaceRef.current.areas.find(a=>a.id===areaId),p=area?.pdf,doc=p&&pdfs.current.get(p.key);
    if(!p||!doc||!area||pdfEpubLoading)return;
    if(pdfAccess(doc).passwordRequired||!pdfAccess(doc).verified){setNotice('PDF protegido: visualização como EPUB bloqueada.');return;}
    pdfEpubAbort.current?.abort();
    const ctrl=new AbortController();pdfEpubAbort.current=ctrl;setPdfEpubLoading(true);
    setBgTask({kind:'read-as-epub',pdfId:p.key,title:area.title,done:0,total:doc.numPages,phase:'running',message:'Preparando «'+area.title+'» no modo EPUB…'});
    try{
      if(!epubModule.current)epubModule.current=await import('../modules/epub/epub-module');
      const {pdfToVirtualEpubBook}=await import('../modules/pdf/conversion-render');
      const book=await pdfToVirtualEpubBook(doc,area.title,ctrl.signal,(done,total)=>{
        if(!ctrl.signal.aborted)setBgTask(prev=>prev&&prev.kind==='read-as-epub'?{...prev,done,total}:prev);
      });
      if(ctrl.signal.aborted){book.dispose();return;}
      const baseStyle=readSavedEpubStyle();
      const approxChapter=book.chapters.length<=1?0:Math.min(book.chapters.length-1,Math.floor(((p.page-1)/Math.max(1,doc.numPages))*book.chapters.length));
      const state=readingState({...baseStyle,chapter:approxChapter,fraction:0},book.chapters.length);
      setPdfEpubView(prev=>{prev?.book.dispose();return {key:p.key,title:area.title,book,state};});
      setBgTask(prev=>prev&&prev.kind==='read-as-epub'?null:prev);
      setNotice('');
    }catch(e){
      if(!ctrl.signal.aborted){
        const msg=e instanceof Error?e.message:'Não foi possível abrir este PDF como EPUB.';
        setBgTask({kind:'read-as-epub',pdfId:p.key,title:area.title,done:0,total:doc.numPages,phase:'error',message:msg});
      }
    }finally{
      if(pdfEpubAbort.current===ctrl)pdfEpubAbort.current=null;
      setPdfEpubLoading(false);
    }
  }
  function applyFullscreen(next:boolean){
    setFullscreen(next);
    if(next)setContext(null);
    void window.marcialReader.setFullscreen?.(next).catch(()=>{});
  }
  function performCloseTab(id:number){
    const area=workspaceRef.current.areas.find(a=>a.id===id);
    if(area?.pdf){dirtyPdfs.current.delete(area.pdf.key);if(pdfEpubView?.key===area.pdf.key)closePdfEpubView();}
    const focused=document.activeElement?.closest('.tab-pair');
    if(focused?.contains(document.querySelector('[data-testid=area-'+id+']')))requestAnimationFrame(()=>{const nextId=workspaceRef.current.active;document.querySelector<HTMLElement>(nextId===0?'[data-testid=home-tab]':'[data-testid=area-'+nextId+']')?.focus();});
    setWorkspace(s=>closeArea(s,id));
    setContext(null);
  }
  function requestCloseTab(id:number){
    const area=workspaceRef.current.areas.find(a=>a.id===id);
    if(!area)return;
    if(area.pdf&&dirtyPdfs.current.has(area.pdf.key)){
      setContext(null);
      setConfirmClose({id:area.id,title:area.title,pdfKey:area.pdf.key});
      return;
    }
    performCloseTab(id);
  }
  useEffect(()=>{
    const d=confirmCloseRef.current;if(!d)return;
    if(confirmClose&&!d.open)d.showModal();
    else if(!confirmClose&&d.open)d.close();
  },[confirmClose]);
  const workspaceRef=useRef(workspace);workspaceRef.current=workspace;
  const [ribbon,setRibbon]=useState<Ribbon>('Arquivo');
  const [context,setContext]=useState<Context|null>(null);
  const [storageError,setStorageError]=useState(false);
  const menuRef=useRef<HTMLDivElement>(null);
  const anchorRef=useRef<HTMLButtonElement|null>(null);
  const change=(key:Toggle)=>{
    const focused=document.activeElement;
    if(key==='panel'&&focused?.closest('.sidebar,.epub-outline,.pdf-thumbnails,.study-list'))restoreFocus('[data-testid=toggle-panel]');
    if(key==='toolbar'&&focused?.closest('.upper,.epub-tools,.study-tools'))restoreFocus('[data-testid=toggle-toolbar]');
    setPrefs(p=>toggle(p,key));
  };
  function showHelp(){helpOrigin.current=document.activeElement as HTMLElement;setContext(null);setHelpOpen(true);}
  function closeHelp(){setHelpOpen(false);returnFocus(helpOrigin.current);}
  function closeNotebook(){setNotebookOpen(false);restoreFocus('[data-testid=quick-notebook]');}
  function showLibrary(){libraryOrigin.current=document.activeElement as HTMLElement;setLibraryOpen(true);}
  function closeLibrary(){setLibraryOpen(false);returnFocus(libraryOrigin.current,'[data-testid="quick-library"]');}
  const createArea=()=>{if(!openingRef.current)setWorkspace(addArea);setContext(null);};
  async function openDocuments(mode:"all"|"pdf"|"epub"="all",dropped=false,libraryId?:string,recent?:ReadingEntry,external=false){
    const slots=MAX_AREAS-workspaceRef.current.areas.length;
    if(openingRef.current||slots<1){if(dropped)setNotice(slots<1?'Limite de cinco abas atingido. Feche uma aba para abrir outro documento.':'Aguarde a abertura em andamento.');return;}
    const controller=new AbortController();openAbort.current=controller;const signal=controller.signal;
    openingRef.current=true;setOpening(true);setNotice('');setNotebookOpen(false);setNotebookTarget(null);
    const pending=new Set<string>();
    const release=(id:string)=>{const doc=pdfs.current.get(id);if(doc){pdfs.current.delete(id);pdfModule.current?.disposePdf(doc);}const book=epubs.current.get(id);if(book){epubs.current.delete(id);book.dispose();}void window.marcialReader.releasePdf(id).catch(()=>{});};
    try{
      const result=await (external?window.marcialReader.openExternal(slots):recent?window.marcialReader.openHistory(slots,recent.id):libraryId?window.marcialReader.openLibrary(slots,libraryId):dropped?window.marcialReader.openDroppedDocuments(slots):window.marcialReader.openDocuments(slots,mode));
      if(!result.ok){setNotice(signal.aborted?'Abertura cancelada.':result.error);return;}
      for(const file of result.value.files)pending.add(file.id);
      const errors=[...result.value.errors];
      for(const file of result.value.files){
        if(signal.aborted)break;
        try{
          if(file.format==='pdf'){
            const module=pdfModule.current??await import('../modules/pdf/pdf-module');pdfModule.current=module;
            if(signal.aborted)break;
            const doc=await module.loadPdf(file.bytes,false,(retry,signal)=>askPassword(file.name,retry,signal),signal);pdfs.current.set(file.id,doc);
            const saved=await window.marcialReader.loadPdfView(file.id).catch(()=>null);
            if(signal.aborted)break;
            if(!saved?.ok)errors.push(file.name+': ajuste de leitura não pôde ser recuperado.');
            setWorkspace(s=>addPdfArea(s,file.name,file.id,doc.numPages,pdfViewPreference(saved?.ok?saved.value:null),recent?.format==='pdf'?recent.position:1));
          }else{
            const module=epubModule.current??await import('../modules/epub/epub-module');epubModule.current=module;
            if(signal.aborted)break;
            const book=await module.loadEpub(file.bytes,file.name,signal);epubs.current.set(file.id,book);
            const saved=await window.marcialReader.loadEpubState(file.id).catch(()=>null);
            if(signal.aborted)break;
            const rawSaved=saved?.ok?saved.value:null;
            const isFreshDefault=!rawSaved||(rawSaved.chapter===0&&rawSaved.fraction===0&&rawSaved.font===12&&rawSaved.family==='original'&&rawSaved.paper==='light'&&rawSaved.margin===24&&rawSaved.line===1.6&&rawSaved.toc===true);
            const state=readingState(isFreshDefault?{...rawSaved,...readSavedEpubStyle(),chapter:0,fraction:0}:rawSaved,book.chapters.length);
            setWorkspace(s=>addEpubArea(s,file.name,file.id,state));
          }
          pending.delete(file.id);
        }catch(e){
          if(signal.aborted)break;
          const msg=e instanceof Error&&['Abertura do PDF cancelada.','Limite de tentativas de senha atingido.','Tempo limite ao abrir PDF.','Senha inválida.','EPUB de layout fixo não suportado nesta etapa.','XHTML inválido.','EPUB excede o limite de complexidade.','EPUB excede o limite de texto.','Tempo de leitura do EPUB excedido.','Tempo limite do EPUB.'].includes(e.message)?e.message:'Documento inválido, protegido ou não suportado.';
          errors.push(file.name+': '+msg);release(file.id);pending.delete(file.id);
        }
      }
      setNotice(signal.aborted?'Abertura cancelada. Abas já abertas foram preservadas.':errors.join(' · '));
    }catch{setNotice(signal.aborted?'Abertura cancelada.':'Não foi possível abrir o documento.');}
    finally{for(const id of pending)release(id);openAbort.current=null;openingRef.current=false;setOpening(false);}
  }

  useEffect(()=>{
    let active=true,checking=false,notified=false;
    const timer=window.setInterval(async()=>{
      if(!active||checking||openingRef.current||modalOpen())return;
      checking=true;
      try{
        const pending=await window.marcialReader.externalPending();
        if(!active||!pending||openingRef.current||modalOpen()){if(!pending)notified=false;return;}
        if(workspaceRef.current.areas.length>=MAX_AREAS){if(!notified)setNotice('PDF do Explorador aguardando. Feche uma aba para abrir.');notified=true;return;}
        notified=false;await openDocuments('pdf',false,undefined,undefined,true);
      }catch{}finally{checking=false;}
    },500);
    return()=>{active=false;window.clearInterval(timer);};
  },[]);

  useEffect(()=>{
    const files=(e:DragEvent)=>Array.from(e.dataTransfer?.types??[]).includes('Files');
    const over=(e:DragEvent)=>{e.preventDefault();if(files(e)&&!modalOpen()){if(e.dataTransfer)e.dataTransfer.dropEffect='copy';setDragging(true);}};
    const leave=(e:DragEvent)=>{if(!e.relatedTarget)setDragging(false);};
    const drop=(e:DragEvent)=>{e.preventDefault();setDragging(false);if(files(e)&&!modalOpen())void openDocuments('all',true);};
    window.addEventListener('dragover',over);window.addEventListener('dragleave',leave);window.addEventListener('drop',drop);
    return()=>{window.removeEventListener('dragover',over);window.removeEventListener('dragleave',leave);window.removeEventListener('drop',drop);};
  },[]);
  const previousKeys=useRef(new Set<string>());
  useEffect(()=>{
    const keys=new Set(workspace.areas.map(a=>a.pdf?.key??a.epub?.key).filter((v):v is string=>!!v));
    const removed=new Set([...previousKeys.current].filter(key=>!keys.has(key)));previousKeys.current=keys;
    for(const [key,book] of epubs.current)if(removed.has(key)){epubs.current.delete(key);book.dispose();void window.marcialReader.releasePdf(key).catch(()=>{});}
    for(const [key,doc] of pdfs.current)if(removed.has(key)){pdfs.current.delete(key);pdfModule.current?.disposePdf(doc);void window.marcialReader.releasePdf(key).catch(()=>{});}
  },[workspace.areas]);
  const lastSaved=useRef(new Map<string,string>());
  useEffect(()=>{
    const keys=new Set<string>();
    for(const area of workspace.areas){if(!area.epub)continue;const {key,state}=area.epub;keys.add(key);const serialized=JSON.stringify(state);
      if(lastSaved.current.get(key)!==serialized){lastSaved.current.set(key,serialized);writeSavedEpubStyle(state);void window.marcialReader.saveEpubState(key,state).then(r=>{if(!r.ok){lastSaved.current.delete(key);setNotice('Não foi possível salvar a posição EPUB.');}}).catch(()=>{lastSaved.current.delete(key);setNotice('Não foi possível salvar a posição EPUB.');});}}
    for(const key of lastSaved.current.keys())if(!keys.has(key))lastSaved.current.delete(key);
  },[workspace.areas]);
  const historySaved=useRef(new Map<string,string>());
  useEffect(()=>{
    const keys=new Set<string>();
    for(const a of workspace.areas){
      const key=a.pdf?.key??a.epub?.key;if(!key)continue;keys.add(key);
      const book=a.epub&&epubs.current.get(key),position=a.pdf?.page??(a.epub?a.epub.state.chapter+1:1),total=a.pdf?.pages??book?.chapters.length??1;
      const serial=position+'/'+total;if(historySaved.current.get(key)===serial)continue;historySaved.current.set(key,serial);
      void window.marcialReader.recordReading(key,position,total).then(r=>{if(!r.ok)historySaved.current.delete(key);}).catch(()=>historySaved.current.delete(key));
    }
    for(const key of historySaved.current.keys())if(!keys.has(key))historySaved.current.delete(key);
  },[workspace.areas]);
  function changePdfView(id:number,patch:Partial<Pick<PdfState,'page'|'zoom'|'dark'|'rotation'|'fit'|'layout'>>){
    const current=workspaceRef.current;
    const before=current.areas.find(a=>a.id===id)?.pdf;
    const next=updatePdfArea(current,id,patch);
    const after=next.areas.find(a=>a.id===id)?.pdf;
    if(before&&after&&(before.fit!==after.fit||before.zoom!==after.zoom)){
      // Enviar apenas mudanças intencionais, não sobrescrever com padrão ao abrir outra aba.
      void window.marcialReader.savePdfView(after.key,{fit:after.fit,zoom:after.zoom}).then(r=>{if(!r.ok)setNotice('Não foi possível salvar o ajuste PDF.');}).catch(()=>setNotice('Não foi possível salvar o ajuste PDF.'));
    }
    workspaceRef.current=next;
    setWorkspace(s=>updatePdfArea(s,id,patch));
  }
  function openOrganizer(){
    const a=workspaceRef.current.areas.find(a=>a.id===workspaceRef.current.active),p=a?.pdf,doc=p&&pdfs.current.get(p.key);if(!p||!doc||!a||savingPdfRef.current)return;
    if(pdfAccess(doc).passwordRequired||!pdfAccess(doc).verified){setNotice('PDF protegido: operação bloqueada nesta etapa.');return;}
    setSearchOpen(false);setHighlight(null);setContext(null);setOrganizerTarget({id:p.key,title:a.title,doc,others:workspaceRef.current.areas.flatMap(x=>{const d=x.pdf&&pdfs.current.get(x.pdf.key);return d&&x.id!==a.id?[{title:x.title,doc:d}]:[];})});
  }
  function closeOrganizer(){setOrganizerTarget(null);requestAnimationFrame(()=>document.querySelector<HTMLElement>('[data-testid=quick-organizer]')?.focus({preventScroll:true}));}
  function openProcessing(){
    const a=workspaceRef.current.areas.find(a=>a.id===workspaceRef.current.active),p=a?.pdf,doc=p&&pdfs.current.get(p.key);if(!p||!doc||!a||savingPdfRef.current)return;
    if(pdfAccess(doc).passwordRequired||!pdfAccess(doc).verified){setNotice('PDF protegido: operação bloqueada nesta etapa.');return;}
    setSearchOpen(false);setHighlight(null);setContext(null);setNotebookOpen(false);setProcessingTarget({id:p.key,title:a.title,doc,page:p.page});
  }
  function closeProcessing(){setProcessingTarget(null);requestAnimationFrame(()=>document.querySelector<HTMLElement>('[data-testid=quick-processing]')?.focus({preventScroll:true}));}
  function openConvert(){
    const a=workspaceRef.current.areas.find(a=>a.id===workspaceRef.current.active),p=a?.pdf,doc=p&&pdfs.current.get(p.key);if(!p||!doc||!a||savingPdfRef.current)return;
    if(pdfAccess(doc).passwordRequired||!pdfAccess(doc).verified){setNotice('PDF protegido: operação bloqueada nesta etapa.');return;}
    convertOrigin.current=document.activeElement as HTMLElement;setSearchOpen(false);setHighlight(null);setContext(null);setNotebookOpen(false);setConvertTarget({id:p.key,title:a.title,page:p.page,doc});
  }
  function closeConvert(){setConvertTarget(null);returnFocus(convertOrigin.current);}
  function openPrint(){
    const a=workspaceRef.current.areas.find(a=>a.id===workspaceRef.current.active),p=a?.pdf,doc=p&&pdfs.current.get(p.key);if(!p||!doc||!a)return;
    if(pdfAccess(doc).passwordRequired||!pdfAccess(doc).verified){setNotice('PDF protegido por senha: impressão bloqueada nesta etapa.');return;}
    setSearchOpen(false);setHighlight(null);setContext(null);setNotebookOpen(false);setPrintTarget({id:p.key,title:a.title,page:p.page,doc});
  }
  function closePrint(){setPrintTarget(null);requestAnimationFrame(()=>document.querySelector<HTMLElement>('[data-testid=pdf-scroll]')?.focus({preventScroll:true}));}
  useEffect(()=>{
    function onPdfKey(e:KeyboardEvent){
      if(modalOpen()||e.defaultPrevented||e.isComposing)return;
      if(e.key==='F11'&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey&&!e.repeat){
        e.preventDefault();applyFullscreen(!fullscreenRef.current);return;
      }
      if(e.key==='Escape'&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey&&!e.repeat&&fullscreenRef.current){
        e.preventDefault();applyFullscreen(false);return;
      }
      if(e.repeat||!e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return;
      const k=e.key.toLowerCase();
      if(k==='p'){e.preventDefault();openPrint();}
      if(k==='o'){e.preventDefault();void openDocuments();}
      if(k==='f'){e.preventDefault();setSearchOpen(true);requestAnimationFrame(()=>document.querySelector<HTMLInputElement>('[data-testid=search-query]')?.focus({preventScroll:true}));}
      if(k==='w'){e.preventDefault();const activeId=workspaceRef.current.active;if(activeId!==0)requestCloseTab(activeId);}
    }
    window.addEventListener('keydown',onPdfKey);return()=>window.removeEventListener('keydown',onPdfKey);
  },[]);
  function showNotebook(current=false){setNotebookTarget(null);setInitialNotebookDoc(current?(workspaceRef.current.areas.find(a=>a.id===workspaceRef.current.active)?.pdf?.key??workspaceRef.current.areas.find(a=>a.id===workspaceRef.current.active)?.epub?.key??null):null);setSearchOpen(false);setHighlight(null);setNotebookOpen(true);restoreFocus('[data-testid=notebook-query]');}
  async function savePdfCopy(targetId?:number):Promise<boolean>{
    const area=workspaceRef.current.areas.find(a=>a.id===(targetId??workspaceRef.current.active)),key=area?.pdf?.key,doc=key&&pdfs.current.get(key);
    if(!key||!doc||savingPdfRef.current)return false;
    if(pdfAccess(doc).passwordRequired||!pdfAccess(doc).verified){setNotice('PDF protegido: salvamento bloqueado nesta etapa.');return false;}
    savingPdfRef.current=true;setSavingPdf(true);setNotice('Preparando cópia PDF anotada e verificando integridade…');
    try{const r=await window.marcialReader.listStudy(key);if(!r.ok)throw Error(r.error);const {createAnnotatedCopy}=await import('../modules/pdf/pdf-export');const bytes=await createAnnotatedCopy(doc,r.value);const out=await window.marcialReader.saveAnnotatedCopy(key,bytes);if(!out.ok)throw Error(out.error);
      if(!out.value.canceled)dirtyPdfs.current.delete(key);
      setNotice(out.value.canceled?'Exportação cancelada.':'Cópia PDF anotada salva: '+out.value.name+' · original preservado.');
      return !out.value.canceled;
    }catch(e){setNotice(e instanceof Error?e.message:'Não foi possível salvar a cópia.');return false;}
    finally{savingPdfRef.current=false;setSavingPdf(false);}
  }
  function goNotebook(row:NotebookRow){const area=workspaceRef.current.areas.find(a=>a.pdf?.key===row.lease||a.epub?.key===row.lease);if(!area||!row.lease)return;setNotebookTarget({key:row.lease,mark:row.id,seq:Date.now()});setNotebookOpen(false);setWorkspace(s=>row.format==='epub'?selectArea(s,area.id):updatePdfArea(selectArea(s,area.id),area.id,{page:row.page}));}
  useEffect(()=>{const k=(e:KeyboardEvent)=>{if(!modalOpen()&&!e.defaultPrevented&&!e.isComposing&&e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.repeat&&e.key.toLowerCase()==='s'){if(workspaceRef.current.areas.find(a=>a.id===workspaceRef.current.active)?.pdf){e.preventDefault();void savePdfCopy();}}};window.addEventListener('keydown',k);return()=>window.removeEventListener('keydown',k);},[]);
  async function backupData(){
    if(backupRef.current)return;backupRef.current=true;setBackupBusy(true);
    try{const result=await window.marcialReader.backupData();setNotice(result.ok?result.value.canceled?'Backup cancelado.':'Backup verificado: '+result.value.name+' ('+Math.ceil((result.value.bytes??0)/1024)+' KiB).':result.error);}
    catch{setNotice('Falha ao criar backup.');}finally{backupRef.current=false;setBackupBusy(false);}
  }
  const openDisabled=opening||workspace.areas.length>=MAX_AREAS;
  useEffect(()=>{
    let live=true;
    (async()=>{
      try{
        const result=await (window.marcialReader as PreferencesBridge).loadPreferences(prefs);
        if(!live)return;
        if(result.ok){setPrefs(readPreferences(JSON.stringify(result.value)));setDbReady(true);}
        else setStorageError(true);
      }catch{if(live)setStorageError(true);}
      finally{if(live)setReady(true);}
    })();
    return()=>{live=false;};
  },[]);
  useEffect(()=>{document.documentElement.dataset.theme=prefs.theme;},[prefs.theme]);
  useEffect(()=>{
    if(!ready||!dbReady)return;
    let live=true;
    window.marcialReader.savePreferences(prefs).then(result=>{if(live)setStorageError(!result.ok);}).catch(()=>{if(live)setStorageError(true);});
    return()=>{live=false;};
  },[prefs,ready,dbReady]);
  useEffect(()=>{
    function onKey(e:KeyboardEvent){
      const t=e.target;
      const editable=t instanceof HTMLElement&&(t.matches('input,textarea,select')||t.isContentEditable);
      const action=shortcut(e.key,e.repeat,e.ctrlKey||e.altKey||e.metaKey||e.shiftKey,editable);
      if(action&&ready&&!e.defaultPrevented&&!modalOpen()){e.preventDefault();change(action);setContext(null);}
    }
    window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey);
  },[ready]);
  useEffect(()=>{
    if(!ready)return;
    const handler=(e:KeyboardEvent)=>{
      if(e.defaultPrevented)return;
      const action=keyboardAction(e.key,e.ctrlKey,e.shiftKey,e.altKey,e.metaKey,e.repeat,e.isComposing,modalOpen()||!!context);
      if(!action)return;
      e.preventDefault();e.stopPropagation();
      if(action==='help')showHelp();
      else if(action==='zone-next'||action==='zone-prev')focusZone(action==='zone-next'?1:-1);
      else{
        const ids=[0,...workspaceRef.current.areas.map(a=>a.id)],i=cycleIndex(ids.length,ids.indexOf(workspaceRef.current.active),action==='tab-next'?1:-1),id=ids[i];
        setNotebookOpen(false);setNotebookTarget(null);setWorkspace(s=>selectArea(s,id));restoreFocus(id===0?'[data-testid=home-tab]':'[data-testid=area-'+id+']');
      }
    };
    window.addEventListener('keydown',handler,true);return()=>window.removeEventListener('keydown',handler,true);
  },[ready,context]);
  useEffect(()=>{if(context)menuRef.current?.querySelector('button')?.focus();},[context]);
  useEffect(()=>{
    if(!context)return;
    const dismiss=(e:PointerEvent)=>{if(e.target instanceof Node&&!menuRef.current?.contains(e.target))setContext(null);};
    window.addEventListener('pointerdown',dismiss);
    return()=>window.removeEventListener('pointerdown',dismiss);
  },[context]);
  // Capture Escape before the PDF drawing tool can cancel its current draft.
  function closeSearch(){
    setSearchOpen(false);setHighlight(null);
    requestAnimationFrame(()=>{
      (document.querySelector<HTMLElement>('[data-testid=pdf-scroll]')??document.querySelector<HTMLElement>('[data-testid=quick-search]'))?.focus({preventScroll:true});
    });
  }
  useEffect(()=>{
    if(!context&&(!searchOpen||notebookOpen))return;
    const dismiss=(e:KeyboardEvent)=>{
      if(modalOpen())return;
      const action=escapeAction(e.key,e.repeat,e.ctrlKey||e.altKey||e.metaKey||e.shiftKey,e.isComposing,!!context,searchOpen&&!notebookOpen);
      if(!action)return;
      e.preventDefault();e.stopImmediatePropagation();
      if(action==='menu'){setContext(null);anchorRef.current?.focus({preventScroll:true});}
      else closeSearch();
    };
    window.addEventListener('keydown',dismiss,true);
    return()=>window.removeEventListener('keydown',dismiss,true);
  },[context,searchOpen,notebookOpen]);
  const ConvertDialog=pdfModule.current?.ConvertDialog,ProcessingDialog=pdfModule.current?.ProcessingDialog,OrganizerDialog=pdfModule.current?.OrganizerDialog,PrintDialog=pdfModule.current?.PrintDialog,PdfReader=pdfModule.current?.PdfReader,EpubReader=epubModule.current?.EpubReader;
  const active=workspace.areas.find(a=>a.id===workspace.active);
  // Ao entrar em um EPUB, o painel de busca PDF não ocupa a área de leitura.
  useEffect(()=>{if(active?.epub){setSearchOpen(false);setHighlight(null);}},[active?.id]);
  const openContext=(id:number,button:HTMLButtonElement)=>{anchorRef.current=button;setContext({id,left:Math.max(8,Math.min(button.getBoundingClientRect().left,window.innerWidth-226))});};
  const closeMenu=(op:'one'|'others'|'all')=>{
    if(context){
      if(op==='one'){requestCloseTab(context.id);return;}
      setWorkspace(s=>op==='others'?closeOthers(s,context.id):closeAll(s));
    }
    setContext(null);requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('[data-testid=home-tab]')?.focus());
  };
  if(!ready)return <main className="workspace" role="status">Carregando preferências locais…</main>;
  return <div className={'app '+(prefs.compact?'compact':'expanded')+(fullscreen?' fullscreen':'')} data-testid="shell" data-fullscreen={fullscreen?'true':undefined}>
    <button type="button" className="skip-reading" data-testid="skip-to-reading" onClick={focusReadingArea}>Ir para a área de leitura</button>
    <div className="a11y-only" role="status" aria-live="polite" aria-atomic="true" data-testid="workspace-announcement">{notebookOpen?'Caderno de Estudos':active?'Área de trabalho: '+active.title:'Início'}</div>
    {prefs.toolbar&&!fullscreen&&<div data-testid="upper-bars" className="upper">
      <header className="topbar" data-focus-zone="cabeçalho">
        <div className="brand"><button className="brand-button" data-testid="about-open" type="button" onClick={showAbout} aria-label="Sobre o MarcialReader" title="Sobre o MarcialReader"><img className="brand-logo" src="./brand/marcialreader.png" alt="" width="28" height="28"/></button><div className="wordmark">Marcial<span>Reader</span></div><div className="brand-desc">Leitura e documentos</div></div>
        <div className="top-actions"><span className="offline"><Icon name="offline"/> Local · Offline</span><button className="button theme" data-testid="theme" data-focus-default onClick={()=>change('theme')}><Icon name={prefs.theme==='light'?'moon':'sun'}/>{prefs.theme==='light'?'Modo noturno':'Modo claro'}</button></div>
      </header>
      <nav data-focus-zone="categorias" aria-label="Categorias da barra de ferramentas" className="ribbon-tabs">
        {ribbons.map(r=><button key={r} aria-pressed={ribbon===r} aria-controls="command-ribbon" onClick={()=>setRibbon(r)}>{r}</button>)}
        <span className="ribbon-spacer"/><span className="dev-label">v1.0.0</span>
      </nav>
      <div id="command-ribbon" className="ribbon" data-focus-zone="ferramentas" role="group" aria-label={'Ferramentas: '+ribbon}>
        {ribbon==='Arquivo'&&<><section className="command-group" data-accent="blue" aria-label="Abrir e navegar"><h2>Abrir e navegar</h2><div className="tool-group"><Tool icon="folder" label="Abrir PDF / EPUB" id="open-pdf" disabled={openDisabled} action={()=>void openDocuments()} hint="Ctrl + O"/><Tool icon="plus" label="Nova área" id="new-area" action={createArea} disabled={openDisabled}/><Tool icon="home" label="Início" action={()=>{setNotebookOpen(false);setNotebookTarget(null);setWorkspace(s=>selectArea(s,0));}}/></div></section><section className="command-group" data-accent="cyan" aria-label="Criar e converter"><h2>Criar e converter</h2><div className="tool-group"><Tool icon="pdf" label="Criar PDF" id="create-pdf" action={showCreatePdf}/><Tool icon="pdf" label="PDF de imagens" id="create-image-pdf" action={showImagePdf}/><Tool icon="pdf" label="Converter PDF" id="convert-pdf" disabled={!active?.pdf||savingPdf} action={openConvert}/><Tool icon="pdf" label="Office / HTML / EPUB para PDF" id="office-open" action={showOffice}/></div></section><section className="command-group" data-accent="orange" aria-label="Organizar e salvar"><h2>Organizar e salvar</h2><div className="tool-group"><Tool icon="layout" label="Organizar páginas" id="organize-pdf" disabled={!active?.pdf||savingPdf} action={openOrganizer}/><Tool icon="sliders" label="Recortar / Compactar" id="process-pdf" disabled={!active?.pdf||savingPdf} action={openProcessing}/><Tool icon="print" label="Imprimir" id="print-pdf" disabled={!active?.pdf} action={openPrint} hint="Imprimir PDF (Ctrl + P)"/><Tool icon="pdf" label="Salvar PDF como" id="save-pdf-copy" disabled={!active?.pdf||savingPdf} action={()=>void savePdfCopy()} hint="Salvar nova cópia com marcações e imagens (Ctrl + S)"/><Tool icon="book" label="Exportar marcações" id="export-marks" action={()=>showNotebook(true)}/></div></section></>}
        {ribbon==='Leitura'&&<section className="command-group" data-accent="blue" aria-label="Documentos e pesquisa"><h2>Documentos e pesquisa</h2><div className="tool-group"><Tool icon="pdf" label="Abrir PDF" disabled={openDisabled} action={()=>void openDocuments("pdf")}/><Tool icon="sliders" label="Pesquisar PDFs" action={()=>setSearchOpen(true)}/><Tool icon="book" label="Abrir EPUB" id="open-epub" disabled={openDisabled} action={()=>void openDocuments("epub")}/></div></section>}
        {ribbon==='Exibir'&&<section className="command-group" data-accent="violet" aria-label="Interface e tema"><h2>Interface e tema</h2><div className="tool-group"><Tool icon="panel" label="Meu Espaço" pressed={prefs.panel} action={()=>change('panel')} hint="Alternar painel (F7)"/><Tool icon="toolbar" label="Ocultar barras" action={()=>change('toolbar')} hint="Alternar barras (F8)"/><Tool icon="layout" label={prefs.compact?'Expandir':'Compactar'} action={()=>change('compact')}/><Tool icon={prefs.theme==='light'?'moon':'sun'} label="Tema" action={()=>change('theme')}/></div></section>}
        {ribbon==='Ferramentas'&&<><section className="command-group" data-accent="blue" aria-label="Edição e comparação"><h2>Edição e comparação</h2><div className="tool-group"><Tool icon="layout" label="Comparar PDFs" id="compare-open" action={showCompare} hint="Comparar dois PDFs abertos" disabled={opening}/><Tool icon="layout" label="Organizar páginas" id="tools-organize-pdf" disabled={!active?.pdf||savingPdf} action={openOrganizer} hint="Reordenar, rotacionar, dividir, unir e extrair páginas"/><Tool icon="sliders" label="Recortar / Compactar" id="tools-process-pdf" disabled={!active?.pdf||savingPdf} action={openProcessing} hint="Recortar margens e compactar PDF"/></div></section><section className="command-group" data-accent="cyan" aria-label="Conversão e criação"><h2>Conversão e criação</h2><div className="tool-group"><Tool icon="pdf" label="Converter PDF" id="tools-convert-pdf" disabled={!active?.pdf||savingPdf} action={openConvert} hint="Converter PDF para EPUB, TXT, PNG, JPEG ou PDF/A"/><Tool icon="pdf" label="Office / HTML / EPUB → PDF" id="tools-office-open" action={showOffice} hint="Importar DOCX, XLSX, PPTX, HTML ou EPUB para PDF"/><Tool icon="pdf" label="PDF de imagens" id="tools-image-pdf" action={showImagePdf} hint="Criar PDF a partir de imagens JPG ou PNG"/></div></section><section className="command-group" data-accent="violet" aria-label="Estudo e biblioteca"><h2>Estudo e biblioteca</h2><div className="tool-group"><Tool icon="sliders" label="Pesquisar PDFs" id="tools-search-pdf" action={()=>setSearchOpen(true)} hint="Pesquisar texto nos PDFs abertos (Ctrl + F)"/><Tool icon="edit" label="Caderno de Estudos" id="tools-notebook" action={()=>showNotebook()} hint="Consultar e exportar marcações e anotações"/><Tool icon="book" label="Minha biblioteca" id="tools-library" action={showLibrary} hint="Gerenciar catálogo local, favoritos e coleções"/></div></section><section className="command-group" data-accent="green" aria-label="Dados e backup"><h2>Dados e backup</h2><div className="tool-group"><Tool icon="offline" label={backupBusy?'Criando backup…':'Backup dos dados'} id="backup-data" disabled={backupBusy} action={()=>void backupData()} hint="Salvar cópia SQLite verificada; não inclui os livros"/></div></section></>}
        {ribbon==='Ferramentas'&&labMode&&<><section className="command-group" data-accent="violet" aria-label="Diagnóstico de IA"><h2>Diagnóstico de IA</h2><div className="tool-group"><Tool icon="offline" label="IA local (amostras)" id="ai-open" action={showAi} hint="Pesquisa lexical e semântica em amostras"/></div></section><section className="command-group" data-accent="blue" aria-label="Diagnóstico de edição"><h2>Diagnóstico de edição</h2><div className="tool-group"><Tool icon="edit" label="Editor PDF (amostra)" id="editor-lab-open" action={showEditorLab} hint="Documento sintético de diagnóstico"/><Tool icon="edit" label="Estrutura PDF (amostra)" id="structure-open" action={showStructure} hint="Estrutura em documento de demonstração"/><Tool icon="book" label="Editor EPUB (amostra)" id="epub-editor-open" action={showEpubEditor} hint="Edição de livro sintético sem DRM"/><Tool icon="edit" label="Formulários PDF (amostra)" id="form-lab-open" action={showFormLab} hint="AcroForm em amostra"/></div></section><section className="command-group" data-accent="cyan" aria-label="Diagnóstico OCR"><h2>Diagnóstico OCR</h2><div className="tool-group"><Tool icon="sliders" label="OCR (amostras)" id="ocr-open" action={showOcr} hint="Reconhecimento offline em amostras"/><Tool icon="sliders" label="PDF pesquisável (amostra)" id="ocr-pdf-open" action={showOcrPdf} hint="Demonstração de PDF pesquisável"/><Tool icon="sliders" label="Digitalização (amostra)" id="ocr-prep-open" action={showOcrPrep} hint="Pré-processamento em amostras"/><Tool icon="sliders" label="OCR em lote (amostra)" id="ocr-batch-open" action={showOcrBatch} hint="Fila de amostras e diagnóstico WIA"/></div></section><section className="command-group" data-accent="rose" aria-label="Diagnóstico segurança"><h2>Diagnóstico segurança</h2><div className="tool-group"><Tool icon="offline" label="Proteger PDF (amostra)" id="protect-open" action={showProtection} hint="Criptografia AES-256 em amostra"/><Tool icon="offline" label="Sanitizar PDF (amostra)" id="sanitize-open" action={showSanitization} hint="Sanitização em amostra"/><Tool icon="edit" label="Assinaturas (amostra)" id="sign-open" action={showSignature} hint="Marca visual e assinatura CMS em amostra"/><Tool icon="offline" label="Validar assinatura (amostra)" id="verify-sign-open" action={showSignatureValidation} hint="Validação CMS em corpus de teste"/><Tool icon="offline" label="Automação (amostra)" id="pipeline-open" action={showPipeline} hint="Pipelines predefinidos em amostras"/></div></section></>}
      </div>
    </div>}
    {!fullscreen&&<div className="tabstrip">
      <div className="tabs" data-focus-zone="abas" role="group" aria-label="Áreas de trabalho">
        <button data-testid="home-tab" className={'tab home '+(workspace.active===0?'active':'')} aria-pressed={workspace.active===0} onClick={()=>{setNotebookOpen(false);setNotebookTarget(null);setWorkspace(s=>selectArea(s,0));}}><Icon name="home"/>Início</button>
        {workspace.areas.map(a=><div className={'tab-pair '+(workspace.active===a.id?'active':'')} key={a.id}><button className="tab" data-testid={'area-'+a.id} title={a.title} aria-pressed={workspace.active===a.id} onClick={()=>{setNotebookOpen(false);setNotebookTarget(null);setWorkspace(s=>selectArea(s,a.id));}} onContextMenu={e=>{e.preventDefault();openContext(a.id,e.currentTarget);}} onKeyDown={e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();openContext(a.id,e.currentTarget);}}}>{a.title}</button><button className="close-tab" aria-label={'Fechar '+a.title} onClick={()=>requestCloseTab(a.id)}><Icon name="close"/></button></div>)}
        <button className="icon-btn new-tab" data-testid="plus-pdf" aria-label="Abrir PDF ou EPUB" title="Abrir PDF ou EPUB (Ctrl + O)" disabled={openDisabled} onClick={()=>void openDocuments()}><Icon name="plus"/></button>
      </div>
      <div className="layout-controls" data-focus-zone="controles rápidos" role="group" aria-label="Controles rápidos"><button className="icon-btn" data-testid="quick-open" aria-label="Abrir PDF ou EPUB" disabled={openDisabled} title="Abrir PDF ou EPUB (Ctrl + O)" onClick={()=>void openDocuments()}><Icon name="folder"/></button><button className="icon-btn" data-testid="quick-search" title="Pesquisar PDFs (Ctrl + F para abrir, Esc para fechar)" aria-expanded={searchOpen&&!notebookOpen} onClick={()=>{if(searchOpen)closeSearch();else setSearchOpen(true);}}>Buscar</button>
        <button className="icon-btn" data-testid="quick-organizer" disabled={!active?.pdf||savingPdf} title="Organizar páginas PDF" aria-label="Organizar páginas PDF" onClick={openOrganizer}><Icon name="layout"/> Organizar</button><button className="icon-btn" data-testid="quick-processing" disabled={!active?.pdf||savingPdf} title="Recortar e compactar PDF" aria-label="Recortar e compactar PDF" onClick={openProcessing}><Icon name="sliders"/></button><button className="icon-btn" data-testid="quick-print" disabled={!active?.pdf} aria-label="Imprimir PDF" title="Imprimir PDF (Ctrl + P)" onClick={openPrint}><Icon name="print"/></button><button className="icon-btn" data-testid="quick-notebook" aria-pressed={notebookOpen} title="Caderno de Estudos" onClick={()=>notebookOpen?closeNotebook():showNotebook()}>Caderno</button><button className="icon-btn" data-testid="quick-help" aria-label="Ajuda de teclado (F1)" title="Ajuda de teclado (F1)" onClick={showHelp}><Icon name="help"/></button><button className="icon-btn" data-testid="toggle-panel" aria-label={(prefs.panel?'Recolher':'Mostrar')+' Meu Espaço (F7)'} aria-pressed={prefs.panel} title="Alternar Meu Espaço (F7)" onClick={()=>change('panel')}><Icon name="panel"/><span>F7</span></button>
        <button className="icon-btn" data-testid="toggle-toolbar" aria-label={(prefs.toolbar?'Ocultar':'Mostrar')+' barras superiores (F8)'} aria-pressed={prefs.toolbar} title="Alternar barras (F8)" onClick={()=>change('toolbar')}><Icon name="toolbar"/><span>F8</span></button>
        <button className="icon-btn compact-toggle" data-testid="toggle-compact" aria-label={prefs.compact?'Expandir barras':'Compactar barras'} title={prefs.compact?'Expandir barras':'Compactar barras'} onClick={()=>change('compact')}><Icon name="layout"/><span>{prefs.compact?'Expandir':'Compactar'}</span></button>
        <button className="icon-btn" data-testid="quick-library" aria-label="Minha biblioteca" title="Minha biblioteca" onClick={showLibrary}><Icon name="book"/><span>Biblioteca</span></button>
        {!prefs.toolbar&&<button className="icon-btn" aria-label="Alternar tema" title="Alternar tema" onClick={()=>change('theme')}><Icon name={prefs.theme==='light'?'moon':'sun'}/></button>}
      </div>
    </div>}
    {context&&!fullscreen&&<div className="context-wrap"><div ref={menuRef} className="context-menu" style={{left:context.left}} onKeyDown={e=>{if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;e.preventDefault();const buttons=Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));const i=buttons.indexOf(document.activeElement as HTMLButtonElement);buttons[(i+(e.key==='ArrowDown'?1:buttons.length-1))%buttons.length]?.focus();}} onBlur={e=>{if(e.relatedTarget instanceof Node&&!e.currentTarget.contains(e.relatedTarget))setContext(null);}} role="group" aria-label="Opções da aba" data-testid="context-menu"><span>Opções de {workspace.areas.find(a=>a.id===context.id)?.title}</span><button onClick={()=>closeMenu('one')}>Fechar esta aba</button><button onClick={()=>closeMenu('others')} disabled={workspace.areas.length<2}>Fechar outras abas</button><button onClick={()=>closeMenu('all')}>Fechar todas as abas</button></div></div>}
    <div className={'body '+(!prefs.panel||fullscreen?'no-panel':'')}>
      {prefs.panel&&!fullscreen&&<aside className="sidebar" data-testid="space-panel" data-focus-zone="meu espaço" aria-label="Meu Espaço"><div className="side-title"><strong>Meu Espaço</strong><button className="side-close" aria-label="Recolher Meu Espaço" title="F7" onClick={()=>change('panel')}><Icon name="panel"/></button></div><div className="side-caption">ESPAÇO DE TRABALHO</div><button className={'side-link '+(workspace.active===0?'selected':'')} onClick={()=>{setNotebookOpen(false);setNotebookTarget(null);setWorkspace(s=>selectArea(s,0));}}><Icon name="home"/> Início</button>{workspace.areas.map(a=><button className={'side-link '+(workspace.active===a.id?'selected':'')} key={a.id} onClick={()=>{setNotebookOpen(false);setNotebookTarget(null);setWorkspace(s=>selectArea(s,a.id));}}><Icon name="layout"/>{a.title}</button>)}<div className="side-caption">BIBLIOTECA</div><button className="side-link" data-testid="side-library" onClick={showLibrary}><Icon name="book"/> Minha biblioteca</button><button className={'side-link '+(notebookOpen?'selected':'')} data-testid="side-notebook" onClick={()=>showNotebook()}><Icon name="edit"/> Caderno de Estudos</button><div className="side-bottom"><Icon name="offline"/><div>Ambiente local<small>Sem conexão obrigatória</small></div></div></aside>}
      <main className={'workspace '+(notebookOpen?'notebook-workspace':active?.pdf||active?.epub?'pdf-workspace':'')} data-testid="workspace" tabIndex={-1} aria-label="Área de leitura e documentos">
        {notice&&<div className="open-notice" role="alert">{notice}<button onClick={()=>setNotice('')} aria-label="Dispensar aviso">×</button></div>}
        {opening&&<div className="open-notice" role="status">Abrindo documentos… <button type="button" className="button" data-testid="cancel-opening" onClick={cancelOpening}>Cancelar abertura</button></div>}
        {!notebookOpen&&searchOpen&&<SearchPanel areas={workspace.areas} active={workspace.active} docs={pdfs.current} go={(id,page)=>setWorkspace(s=>updatePdfArea(selectArea(s,id),id,{page}))} setHighlight={setHighlight} close={closeSearch}/>}
        {notebookOpen?<Notebook key={initialNotebookDoc??'all'} close={closeNotebook} go={goNotebook} initialDocument={initialNotebookDoc}/>:!active?<div className="home-content" data-focus-zone="início"><div className="intro"><div><p className="eyebrow" data-testid="stage">Versão 1.0.0 · Apache 2.0</p><h1>MarcialReader</h1><p className="subtitle">Seu espaço de leitura e documentos.</p></div><button className="dev-pill" data-testid="home-about" onClick={showAbout}>Sobre · 1.0.0</button></div>
          <div className="hero"><div className="hero-icon hero-brand"><img src="./brand/marcialreader.png" alt="" width="62" height="62"/></div><div><h2>Pronto para construir sua biblioteca</h2><p>Arraste PDFs ou EPUBs do Explorador para esta janela, ou abra pelo botão abaixo. Pesquise texto nos PDFs abertos ou personalize a leitura de livros.</p><button className="primary" disabled={openDisabled} onClick={()=>void openDocuments()}><Icon name="folder"/> Abrir documento</button><button className="button" disabled={workspace.areas.length>=MAX_AREAS} onClick={createArea}><Icon name="plus"/> Nova área de trabalho</button></div></div>
          <button className="button" data-testid="home-create-pdf" onClick={showCreatePdf}><Icon name="pdf"/> Criar novo PDF</button>
          <button className="button" data-testid="home-create-image-pdf" onClick={showImagePdf}><Icon name="pdf"/> Criar PDF de imagens</button>
          <ReadingHistory canOpen={!openDisabled} open={r=>void openDocuments('all',false,undefined,r)}/>
          <h2 className="section-heading">Módulos do MarcialReader</h2><div className="module-grid">
            <article className="module"><div className="module-icon"><Icon name="pdf"/></div><h3>Leitura PDF</h3><p>Zoom, navegação, abas e recursos de leitura.</p><span className="state">Integrado · validado</span></article>
            <article className="module"><div className="module-icon"><Icon name="book"/></div><h3>Leitura EPUB</h3><p>Sumário, temas de papel e tipografia.</p><span className="state">Integrado · validado</span></article>
            <article className="module"><div className="module-icon edit"><Icon name="edit"/></div><h3>Anotação e Edição PDF</h3><p>Imagens, texto livre, marcações, organização e conversão.</p><span className="state">Integrado · validado</span></article>
          </div><div className="subnote"><Icon name="check"/> PDF e EPUB preservados · marcações e imagens locais em PDF e EPUB.</div>
        </div>:active.pdf&&pdfEpubView&&pdfEpubView.key===active.pdf.key&&EpubReader?<div className="pdf-as-epub-wrap">{!fullscreen&&<div className="pdf-as-epub-bar"><button type="button" className="button" data-testid="pdf-as-epub-back" onClick={closePdfEpubView}>← Voltar para PDF</button><span>Visualizando <strong>{pdfEpubView.title}</strong> em modo EPUB refluível</span></div>}<EpubReader key={'pdf-epub-'+pdfEpubView.key} documentKey={pdfEpubView.key} showPanel={()=>setPrefs(p=>({...p,panel:true}))} book={pdfEpubView.book} state={pdfEpubView.state} panel={prefs.panel&&!fullscreen} toolbar={prefs.toolbar&&!fullscreen} fullscreen={fullscreen} update={patch=>setPdfEpubView(prev=>{if(!prev)return null;const next=readingState({...prev.state,...patch},prev.book.chapters.length);writeSavedEpubStyle(next);return {...prev,state:next};})}/></div>:active.pdf&&PdfReader&&pdfs.current.has(active.pdf.key)?<PdfReader key={active.pdf.key} pdf={active.pdf} doc={pdfs.current.get(active.pdf.key)!} query={highlight} notebookTarget={notebookTarget?.key===active.pdf.key?notebookTarget:undefined} panel={prefs.panel&&!fullscreen} toolbar={prefs.toolbar&&!fullscreen} fullscreen={fullscreen} onModified={()=>dirtyPdfs.current.add(active.pdf!.key)} onReadAsEpub={()=>void openPdfAsEpub(active.id)} epubLoading={pdfEpubLoading} update={patch=>changePdfView(active.id,patch)}/>:active.epub&&EpubReader&&epubs.current.has(active.epub.key)?<EpubReader key={active.epub.key} documentKey={active.epub.key} notebookTarget={notebookTarget?.key===active.epub.key?notebookTarget:undefined} showPanel={()=>setPrefs(p=>({...p,panel:true}))} book={epubs.current.get(active.epub.key)!} state={active.epub.state} panel={prefs.panel&&!fullscreen} toolbar={prefs.toolbar&&!fullscreen} fullscreen={fullscreen} update={patch=>setWorkspace(s=>updateEpubArea(s,active.id,patch))}/>:<div className="empty-area" data-focus-zone="área vazia"><div className="hero-icon"><Icon name="layout"/></div><h1>{active.title}</h1><p>Área de trabalho vazia. Abra um PDF ou EPUB em uma nova aba.</p><button className="button" onClick={()=>setWorkspace(s=>selectArea(s,0))}><Icon name="home"/> Ir para Início</button></div>}
      </main>
    </div>
    {libraryOpen&&<LibraryDialog close={closeLibrary} active={active?.pdf?.key??active?.epub?.key} title={active?.title} getMetadata={async()=>{const key=active?.pdf?.key??active?.epub?.key;if(!key)return EMPTY_METADATA;const pdf=pdfs.current.get(key);return pdf?(pdfAccess(pdf).passwordRequired||!pdfAccess(pdf).verified?EMPTY_METADATA:pdfLibraryMetadata(pdf)):epubs.current.get(key)?.metadata??EMPTY_METADATA;}} canOpen={!openDisabled} open={id=>{closeLibrary();void openDocuments('all',false,id);}}/>}
    {passwordPrompt&&<PdfPasswordDialog key={passwordPrompt.sequence} prompt={passwordPrompt}/>}
    {compareTarget&&<CompareDialog sources={compareTarget} close={closeProfessional}/>}
    {epubEditorOpen&&<EpubEditorDialog close={closeProfessional}/>}
    {structureOpen&&<StructureLabDialog close={closeStructure}/>}
    {aiOpen&&<AiLocalDialog close={closeAi} indexSources={indexSources()}/>}
    {pipelineOpen&&<PipelineDialog close={closePipeline}/>}
    {formLabOpen&&<FormLabDialog close={closeFormLab}/>}
    {signatureValidationOpen&&<SignatureValidationDialog close={closeSignatureValidation}/>}
    {signatureOpen&&<SignatureDialog close={closeSignature}/>}
    {sanitizationOpen&&<SanitizationDialog close={closeSanitization}/>}
    {protectionOpen&&<ProtectionDialog close={closeProtection}/>}
    {officeOpen&&<OfficeImportDialog close={closeOffice} notice={setNotice}/>}
    {ocrBatchOpen&&<OcrBatchDialog close={closeOcrBatch}/>}
    {ocrPrepOpen&&<OcrPreprocessDialog close={closeOcrPrep}/>}
    {ocrPdfOpen&&<OcrPdfDialog close={closeOcrPdf}/>}
    {ocrOpen&&<OcrLabDialog close={closeOcr}/>}
    {editorLabOpen&&<EditorLabDialog close={closeEditorLab}/>}
    {createPdfOpen==='blank'&&<CreatePdfDialog close={closeCreatePdf} notice={setNotice}/>}
    {createPdfOpen==='images'&&<ImagePdfDialog close={closeCreatePdf} notice={setNotice}/>}
    {helpOpen&&<KeyboardHelp close={closeHelp}/>}
    {aboutOpen&&<AboutDialog close={closeAbout} labMode={labMode} onToggleLab={()=>setLabMode(v=>!v)}/>}
    {processingTarget&&ProcessingDialog&&<ProcessingDialog key={processingTarget.id} {...processingTarget} close={closeProcessing} notice={setNotice}/>}
    {organizerTarget&&OrganizerDialog&&<OrganizerDialog key={organizerTarget.id} id={organizerTarget.id} title={organizerTarget.title} doc={organizerTarget.doc} others={organizerTarget.others} close={closeOrganizer} notice={setNotice}/>}
    {convertTarget&&ConvertDialog&&<ConvertDialog key={convertTarget.id} id={convertTarget.id} title={convertTarget.title} current={convertTarget.page} doc={convertTarget.doc} close={closeConvert} notice={setNotice} onStartBackgroundEpub={pages=>void startBackgroundEpubConvert(convertTarget.id,convertTarget.title,convertTarget.doc,pages)}/>}
    {printTarget&&PrintDialog&&<PrintDialog key={printTarget.id} id={printTarget.id} title={printTarget.title} current={printTarget.page} doc={printTarget.doc} close={closePrint} notice={setNotice}/>}
    {dragging&&<div className="drop-overlay" data-testid="drop-overlay"><div><Icon name="folder"/><strong>Solte PDFs e EPUBs aqui</strong><span>Até cinco abas · arquivos originais preservados</span></div></div>}
    <dialog ref={confirmCloseRef} className="confirm-close-dialog" data-testid="confirm-close-pdf" aria-labelledby="confirm-close-title" onCancel={e=>{e.preventDefault();setConfirmClose(null);}}>
      {confirmClose&&<>
        <h2 id="confirm-close-title">Fechar aba com alterações no PDF?</h2>
        <p>Foram feitas alterações ou marcações em <strong>{confirmClose.title}</strong> nesta sessão. Deseja salvar uma cópia anotada antes de fechar a aba?</p>
        <div className="confirm-close-actions">
          <button type="button" className="button" data-testid="confirm-close-cancel" onClick={()=>setConfirmClose(null)}>Cancelar</button>
          <button type="button" className="button" data-testid="confirm-close-discard" onClick={()=>{const id=confirmClose.id;setConfirmClose(null);performCloseTab(id);}}>Fechar sem salvar cópia</button>
          <button type="button" className="primary" data-testid="confirm-close-save" disabled={savingPdf} onClick={async()=>{const id=confirmClose.id;setConfirmClose(null);if(await savePdfCopy(id))performCloseTab(id);}}>Salvar cópia e fechar</button>
        </div>
      </>}
    </dialog>
    {bgTask&&<div className="bg-progress-bar" data-testid="bg-progress-bar" role="status" aria-live="polite">
      <div className="bg-progress-info">
        <span>{bgTask.message}</span>
        {bgTask.phase==='running'&&bgTask.total>0&&<strong>{Math.min(100,Math.round(bgTask.done/bgTask.total*100))}% ({bgTask.done}/{bgTask.total})</strong>}
      </div>
      {(bgTask.phase==='running'||bgTask.phase==='saving')&&<div className="bg-progress-track"><div className="bg-progress-fill" style={{width:(bgTask.phase==='saving'?100:bgTask.total>0?Math.min(100,Math.round(bgTask.done/bgTask.total*100)):0)+'%'}}/></div>}
      <div className="bg-progress-actions">
        {bgTask.phase==='running'&&<button type="button" className="button" onClick={cancelBgTask}>Cancelar</button>}
        {bgTask.phase==='ready'&&<><button type="button" className="primary" onClick={()=>void saveBackgroundEpub()}>Salvar EPUB</button><button type="button" className="button" onClick={()=>setBgTask(null)}>Descartar</button></>}
        {bgTask.phase==='error'&&<button type="button" className="button" onClick={()=>setBgTask(null)}>Fechar</button>}
      </div>
    </div>}
    {!fullscreen&&<footer className="statusbar"><span><Icon name="offline"/> {storageError?'Preferências não salvas':dbReady?'SQLite local · Offline':'Offline por padrão'}</span><span>{workspace.areas.length}/{MAX_AREAS} abas</span><span className="status-shortcuts">F1 Ajuda · F6 Regiões · F7/F8 Painéis · F11 Tela cheia · Ctrl+W Fechar aba</span><span>MarcialReader v1.0.0</span></footer>}
  </div>;
}
const node=document.getElementById('root'); if(!node)throw Error('Raiz ausente.');createRoot(node).render(<App/>);
