'use strict';
const startTime=performance.now();
const {app, BrowserWindow, protocol, session, ipcMain, dialog, clipboard} = require('electron');
const {join, resolve, extname} = require('node:path');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const assert = require('node:assert/strict');
const http = require('node:http');
const {ORIGIN, CSP, MIME, assetKey, shouldPermit, webPreferences} = require('./security.cjs');
const {openStore,DEFAULTS}=require('./store.cjs');
const {CHANNELS,createHandlers}=require('./preferences-ipc.cjs');
const {createNotebookService}=require('./notebook.cjs');
const {createPdfService}=require('./pdf-service.cjs');
const {queueExternal,parseExternal}=require('./external-pdf.cjs');
const {authorized}=require('./preferences-ipc.cjs');
const {createEpubEditor,createCompareExport}=require('./epub-editor.cjs');
const {createStructureLab}=require('./pdf-structure.cjs');
const {createOcrPdfLab}=require('./ocr-pdf.cjs');
const {createPreprocessLab}=require('./ocr-preprocess.cjs');
const {createBatchLab}=require('./ocr-batch.cjs');
const {createConversionService}=require('./pdf-conversion.cjs');
const {createAiLocalHandlers}=require('./ai-local.cjs');
const {createGenerativeService}=require('./ai-generative.cjs');
const {createSemanticService}=require('./ai-semantic.cjs');
const {createPipelineService}=require('./pdf-pipeline.cjs');
const {createFormService}=require('./pdf-forms.cjs');
const {createSignatureValidationService}=require('./pdf-signature-validation.cjs');
const {createSignatureService}=require('./pdf-signature.cjs');
const {createSanitizationService}=require('./pdf-sanitization.cjs');
const {createProtectionService}=require('./pdf-protection.cjs');
const {createOfficeService}=require('./office-service.cjs');
const {createOcrLab}=require('./ocr-lab.cjs');
const {createEditorLab}=require('./editor-lab.cjs');
const {createPdfCreator}=require('./pdf-create.cjs');
const {createImagePdfService}=require('./pdf-images.cjs');
const {createRecoveryService}=require('./recovery.cjs');
const {createPrintService,printJob}=require('./pdf-print.cjs');
const quality = process.argv.includes('--mr-quality');
const quickQuality = quality&&process.argv.includes('--mr-quick');
const startupOnly = quality&&process.argv.includes('--mr-startup-only');
const smoke = process.argv.includes('--mr-smoke');
const testMode=smoke||quality;
const externalQueue=queueExternal();
const externalEnabled=app.isPackaged&&!testMode&&process.platform==='win32';
if(externalEnabled)externalQueue.add(process.argv);
const partition = testMode ? 'marcialreader-shell-smoke' : 'persist:marcialreader-shell-v1';
app.setName('MarcialReader');
const tempProfile=testMode?fs.mkdtempSync(join(require('node:os').tmpdir(),'marcialreader-qa-')):null;
const profile=require('./installation-profile.cjs').installationProfile(resolve(__dirname,'../..'),app.getPath('appData'),app.isPackaged);
app.setPath('userData', tempProfile||profile);
protocol.registerSchemesAsPrivileged([{scheme:'marcialreader',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true}},{scheme:'marcialreader-print',privileges:{standard:true,secure:true,supportFetchAPI:true}}]);
const dir = resolve(__dirname,'../../dist');
let win;
let ses;
let store;
let pdfService;
let editorLab,structureLab,epubEditor,ocrLab,ocrPdfLab,ocrPrepLab,ocrBatchLab,officeService,protectionService,sanitizationService,signatureService,signatureValidationService,formService,pipelineService;
let semanticService,generativeService;
let printEvidence=null;
const requestedAssets=new Set();
function localFiles(){
  const files = new Map();
  const index = join(dir,'index.html');
  if (!fs.lstatSync(index).isFile()) throw Error('Execute npm.cmd run build primeiro.');
  files.set('index.html', index);
  const brand=join(dir,'brand','marcialreader.png');
  if(!fs.lstatSync(brand).isFile())throw Error('Logo local ausente. Execute o build.');
  files.set('brand/marcialreader.png',brand);
  for (const entry of fs.readdirSync(join(dir,'assets'),{withFileTypes:true})) {
    const key = 'assets/'+entry.name;
    if (entry.isFile() && assetKey('marcialreader://app/'+key) === key) files.set(key,join(dir,key));
  }
  for(const folder of ['cmaps','standard_fonts','wasm','iccs']){
    for(const e of fs.readdirSync(join(dir,'pdf-assets',folder),{withFileTypes:true})){
      const key='pdf-assets/'+folder+'/'+e.name;
      if(e.isFile()&&assetKey('marcialreader://app/'+key)===key) files.set(key,join(dir,key));
    }
  }
  return files;
}
async function start(){
  const files = localFiles();
  if(!testMode)fs.mkdirSync(app.getPath('userData'),{recursive:true});
  store=openStore(testMode?':memory:':join(app.getPath('userData'),'marcialreader.sqlite'));
  const handlers=createHandlers(store,()=>win);
  ipcMain.handle(CHANNELS.load,handlers.load);
  ipcMain.handle(CHANNELS.save,handlers.save);
  ipcMain.handle('mr:window:fullscreen',(e,...a)=>{
    if(!authorized(e,win)||a.length!==1||typeof a[0]!=='boolean')return {ok:false,error:'Solicitação inválida.'};
    win.setFullScreen(a[0]);
    return {ok:true,value:win.isFullScreen()};
  });
  const ai=createAiLocalHandlers(()=>win);
  ipcMain.handle('mr:ai:status',ai.status);
  ipcMain.handle('mr:ai:search',ai.search);
  semanticService=createSemanticService({getWindow:()=>win,otherBusy:()=>generativeService?.isBusy()});
  generativeService=createGenerativeService({getWindow:()=>win,otherBusy:()=>semanticService.isBusy(),dialog,clipboard});
  for(const method of ['status','run','cancel'])ipcMain.handle('mr:ai:gen:'+method,generativeService[method]);
  for(const method of ['studyCatalog','studyRun','studyClear','studyCopy','studyExport','materialCatalog','materialRun','materialClear','materialExport'])ipcMain.handle('mr:ai:gen:'+method,generativeService[method]);
  for(const method of ['status','search','cancel'])ipcMain.handle('mr:ai:semantic:'+method,semanticService[method]);
  pdfService=createPdfService(dialog,()=>win,store);
  ipcMain.handle('mr:pdf:convert',createConversionService({getWindow:()=>win,hasPdf:pdfService.hasPdf,dialog,documents:()=>app.getPath('documents')}));
  pipelineService=createPipelineService({getWindow:()=>win,dialog,documents:()=>app.getPath('documents')});
  formService=createFormService({getWindow:()=>win,dialog,documents:()=>app.getPath('documents')});
  ipcMain.handle('mr:pdf:form-lab',formService.form);
  for(const [channel,method] of [['preview','inspect'],['start','start'],['status','status'],['cancel','cancel']])ipcMain.handle('mr:pipeline:'+channel,pipelineService[method]);
  signatureValidationService=createSignatureValidationService({getWindow:()=>win,dialog,documents:()=>app.getPath('documents')});
  ipcMain.handle('mr:pdf:validate-signature',signatureValidationService.validate);
  signatureService=createSignatureService({getWindow:()=>win,dialog,documents:()=>app.getPath('documents')});
  ipcMain.handle('mr:pdf:sign',signatureService.sign);
  sanitizationService=createSanitizationService({getWindow:()=>win,dialog,documents:()=>app.getPath('documents')});
  ipcMain.handle('mr:pdf:sanitize',sanitizationService.sanitize);
  protectionService=createProtectionService({getWindow:()=>win,dialog,documents:()=>app.getPath('documents')});
  ipcMain.handle('mr:pdf:protect',protectionService.protect);
  officeService=createOfficeService({getWindow:()=>win,hasPdf:pdfService.hasPdf,dialog,documents:()=>app.getPath('documents'),printPdf:async html=>{
    const isolated=session.fromPartition('marcialreader-office-print');
    isolated.setPermissionCheckHandler(()=>false);
    isolated.setPermissionRequestHandler((_wc,_p,cb)=>cb(false));
    const tmpHtml=join(require('node:os').tmpdir(),'mr-office-print-'+require('node:crypto').randomUUID()+'.html');
    await fsp.writeFile(tmpHtml,html,'utf8');
    const fileUrl=require('node:url').pathToFileURL(tmpHtml).href;
    isolated.webRequest.onBeforeRequest((d,cb)=>cb({cancel:d.url!==fileUrl}));
    const printer=new BrowserWindow({show:false,webPreferences:{...webPreferences,session:isolated}});
    printer.webContents.setWindowOpenHandler(()=>({action:'deny'}));
    printer.webContents.on('will-navigate',e=>e.preventDefault());
    try{await printer.loadURL(fileUrl);return await printer.webContents.printToPDF({printBackground:true,pageSize:'A4',preferCSSPageSize:true});}
    finally{printer.destroy();await fsp.unlink(tmpHtml).catch(()=>{});}
  }});
  for(const n of ['choose','import','export','clear'])ipcMain.handle('mr:office:'+n,officeService[n]);
  ocrLab=createOcrLab({getWindow:()=>win});
  ocrPdfLab=createOcrPdfLab({dialog,getWindow:()=>win});
  ocrPrepLab=createPreprocessLab({getWindow:()=>win});
  ocrBatchLab=createBatchLab({getWindow:()=>win,dialog,documents:()=>app.getPath('documents')});
  for(const name of ['catalog','start','status','cancel','clear','save','scanner'])ipcMain.handle('mr:ocr-batch:'+name,ocrBatchLab[name]);
  ipcMain.handle('mr:ocr-prep:preview',ocrPrepLab.preview);
  ipcMain.handle('mr:ocr-prep:run',ocrPrepLab.run);
  ipcMain.handle('mr:ocr-prep:cancel',ocrPrepLab.cancel);
  ipcMain.handle('mr:ocr-pdf:preview',ocrPdfLab.preview);
  ipcMain.handle('mr:ocr-pdf:run',ocrPdfLab.run);
  ipcMain.handle('mr:ocr-pdf:cancel',ocrPdfLab.cancel);
  ipcMain.handle('mr:ocr-pdf:save',ocrPdfLab.save);
  ipcMain.handle('mr:ocr:status',ocrLab.status);
  ipcMain.handle('mr:ocr:preview',ocrLab.preview);
  ipcMain.handle('mr:ocr:run',ocrLab.run);
  ipcMain.handle('mr:ocr:cancel',ocrLab.cancel);
  ipcMain.handle('mr:ocr:page',async(e,...a)=>{
    if(!authorized(e,win)||a.length!==1||!(a[0] instanceof Uint8Array)||a[0].byteLength<16||a[0].byteLength>8*1024*1024)return {ok:false,error:'Imagem OCR inválida.'};
    const buf=Buffer.from(a[0].buffer,a[0].byteOffset,a[0].byteLength);
    if(buf[0]!==0x89||buf[1]!==0x50||buf[2]!==0x4e||buf[3]!==0x47)return {ok:false,error:'Formato PNG esperado para OCR.'};
    try{
      const {windowsEngine,execute}=require('./ocr-lab.cjs');
      const runtime=windowsEngine();
      const lang=fs.existsSync(join(runtime.data,'por.traineddata'))?'por':'eng';
      const text=await execute(runtime,['stdin','stdout','--tessdata-dir',runtime.data,'-l',lang,'--oem','1','--psm','3','--dpi','220'],buf,undefined,25000,131072);
      return {ok:true,value:text};
    }catch(err){return {ok:false,error:err instanceof Error?err.message:'OCR indisponível.'};}
  });
  epubEditor=createEpubEditor({dialog,getWindow:()=>win});
  ipcMain.handle('mr:epub-editor:prepare',epubEditor.prepare);
  ipcMain.handle('mr:epub-editor:cancel',epubEditor.cancel);
  ipcMain.handle('mr:epub-editor:save',epubEditor.save);
  ipcMain.handle('mr:compare:export',createCompareExport({dialog,getWindow:()=>win}));
  structureLab=createStructureLab({dialog,getWindow:()=>win});
  ipcMain.handle('mr:structure:prepare',structureLab.prepare);
  ipcMain.handle('mr:structure:cancel',structureLab.cancel);
  ipcMain.handle('mr:structure:save',structureLab.save);
  editorLab=createEditorLab({dialog,getWindow:()=>win});
  ipcMain.handle('mr:editor-lab:run',editorLab.run);
  ipcMain.handle('mr:editor-lab:cancel',editorLab.cancel);
  ipcMain.handle('mr:editor-lab:save',editorLab.save);
  const notebook=createNotebookService({dialog,getWindow:()=>win,store,getOpenDocuments:pdfService.getOpenDocuments,printPdf:async html=>{
    // Separate, in-memory, sandboxed print renderer. No network or file access.
    if(Buffer.byteLength(html)>512*1024)throw Error('Relatório PDF muito grande; restrinja os filtros.');
    const isolated=session.fromPartition('marcialreader-print');
    isolated.setPermissionRequestHandler((_wc,_p,cb)=>cb(false));
    isolated.webRequest.onBeforeRequest((d,cb)=>cb({cancel:!d.url.startsWith('data:text/html,')}));
    const printer=new BrowserWindow({show:false,webPreferences:{...webPreferences,session:isolated}});
    printer.webContents.setWindowOpenHandler(()=>({action:'deny'}));
    printer.webContents.on('will-navigate',e=>e.preventDefault());
    try{await printer.loadURL('data:text/html,'+encodeURIComponent(html));return await printer.webContents.printToPDF({printBackground:true,pageSize:'A4',preferCSSPageSize:true});}
    finally{printer.destroy();}
  }});
  ipcMain.handle('mr:pdf:view:load',pdfService.loadPdfView);
  ipcMain.handle('mr:pdf:view:save',pdfService.savePdfView);
  ipcMain.handle('mr:library:list',pdfService.listLibrary);
  ipcMain.handle('mr:reading:record',pdfService.recordReading);
  ipcMain.handle('mr:reading:list',pdfService.listHistory);
  ipcMain.handle('mr:reading:clear',pdfService.clearHistory);
  ipcMain.handle('mr:reading:open',pdfService.openHistory);
  ipcMain.handle('mr:library:catalog',pdfService.catalog);
  const imagePdf=createImagePdfService({dialog,getWindow:()=>win});
  ipcMain.handle('mr:pdf:choose-images',imagePdf.choose);
  ipcMain.handle('mr:pdf:read-image',imagePdf.read);
  ipcMain.handle('mr:pdf:release-images',imagePdf.release);
  ipcMain.handle('mr:pdf:create-images',imagePdf.save);
  ipcMain.handle('mr:pdf:create-blank',createPdfCreator({dialog,getWindow:()=>win}));
  ipcMain.handle('mr:recovery:backup',createRecoveryService({dialog,getWindow:()=>win,store}));
  ipcMain.handle('mr:library:metadata',pdfService.libraryMetadata);
  ipcMain.handle('mr:library:organization',pdfService.libraryOrganization);
  ipcMain.handle('mr:library:organize',pdfService.changeLibraryOrganization);
  ipcMain.handle('mr:library:add',pdfService.addLibrary);
  ipcMain.handle('mr:library:remove',pdfService.removeLibrary);
  ipcMain.handle('mr:library:open',pdfService.openLibrary);
  ipcMain.handle('mr:notebook:list',notebook.list);
  ipcMain.handle('mr:notebook:export',notebook.export);
  ipcMain.handle('mr:pdf:save-copy',pdfService.saveAnnotatedCopy);
  ipcMain.handle('mr:pdf:save-organized',pdfService.saveOrganizedCopy);
  ipcMain.handle('mr:pdf:print',createPrintService({getWindow:()=>win,hasPdf:pdfService.hasPdf,submit:(job,stillOpen)=>printJob({BrowserWindow,session,webPreferences},job,stillOpen,testMode?(pdf,j)=>{printEvidence={pdf,job:j};}:null)}));
  ipcMain.handle('mr:pdf:open',pdfService.open);
  ipcMain.handle('mr:pdf:release',pdfService.release);
  ipcMain.handle('mr:study:list',pdfService.listStudy);
  ipcMain.handle('mr:study:add',pdfService.addStudy);
  ipcMain.handle('mr:study:update',pdfService.updateStudy);
  ipcMain.handle('mr:documents:drop',pdfService.dropDocuments);
  ipcMain.handle('mr:study:remove',pdfService.removeStudy);
  ipcMain.handle('mr:documents:open',pdfService.openDocuments);
  ipcMain.handle('mr:documents:external-pending',(e,...args)=>authorized(e,win)&&!args.length&&externalEnabled&&externalQueue.pending());
  ipcMain.handle('mr:documents:external-open',(e,...args)=>{
    if(!externalEnabled||!authorized(e,win)||args.length!==1||!Number.isInteger(args[0])||args[0]<1||args[0]>5)return {ok:false,error:'Solicitação inválida.'};
    if(pdfService.resourceSnapshot().opening)return {ok:false,error:'Aguarde a abertura.'};
    return pdfService.openExternal(e,args[0],externalQueue.take(args[0]));
  });
  ipcMain.handle('mr:documents:cancel-open',pdfService.cancelOpen);
  ipcMain.handle('mr:epub:marks:list',pdfService.listEpubMarks);
  ipcMain.handle('mr:epub:marks:change',pdfService.changeEpubMarks);
  ipcMain.handle('mr:epub:load',pdfService.loadEpubState);
  ipcMain.handle('mr:epub:save',pdfService.saveEpubState);
  // Sessão própria do shell; preferências visuais locais. Smoke não usa o perfil real.
  ses = session.fromPartition(partition);
  ses.setSpellCheckerEnabled(false);
  ses.setPermissionCheckHandler(()=>false);
  ses.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
  ses.on('will-download',event=>event.preventDefault());
  ses.webRequest.onBeforeRequest((details,cb)=>cb({cancel:!shouldPermit(details.url)}));
  ses.protocol.handle('marcialreader', async request=>{
    const key = assetKey(request.url);
    const file = key && files.get(key);
    if (request.method !== 'GET' || !file) return new Response('',{status:404});
    if(testMode)requestedAssets.add(key);
    try {
      return new Response(await fsp.readFile(file),{headers:{
        'Content-Type':MIME[extname(file)]||'application/octet-stream',
        'Content-Security-Policy':CSP,
        'X-Content-Type-Options':'nosniff',
        'Cache-Control':'no-store'
      }});
    } catch { return new Response('',{status:404}); }
  });
  win = new BrowserWindow({
    title:'MarcialReader',icon:join(dir,'brand','marcialreader.png'),show:!smoke&&(!quality||!quickQuality),width:1100,height:720,minWidth:760,minHeight:520,
    autoHideMenuBar:true,backgroundColor:'#EEF5FC',
    webPreferences:{...webPreferences,partition,backgroundThrottling:!testMode,
      preload:join(__dirname,'../preload/preload.cjs')}
  });
  win.removeMenu();
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',e=>e.preventDefault());
  win.webContents.on('will-frame-navigate',e=>e.preventDefault());
  win.webContents.on('will-redirect',e=>e.preventDefault());
  win.webContents.on('will-attach-webview',e=>e.preventDefault());
  const resetSession=()=>{pdfService.reset();editorLab.reset();structureLab.reset();epubEditor.reset();ocrLab.reset();ocrPdfLab.reset();ocrPrepLab.reset();ocrBatchLab.reset();officeService.reset();protectionService.reset();sanitizationService.reset();signatureService.reset();signatureValidationService.reset();formService.reset();pipelineService.reset();semanticService.reset();generativeService.reset();};
  win.webContents.on('did-start-navigation',(details)=>{if(details.isMainFrame&&!details.isSameDocument)resetSession();});
  win.webContents.on('render-process-gone',(_event,details)=>{
    resetSession();externalQueue.clear();
    if(testMode){console.error('Renderer encerrado durante validação:',details.reason);app.exit(1);return;}
    // No automatic reopen or retry of documents, external processes or writes.
    const failedWindow=win;
    if(failedWindow&&!failedWindow.isDestroyed())void dialog.showMessageBox(failedWindow,{type:'error',title:'MarcialReader',message:'A interface foi encerrada inesperadamente.',detail:'Feche e abra o aplicativo novamente. Os documentos originais não serão reabertos automaticamente. Trabalhos ainda não salvos podem ser perdidos.',buttons:['Fechar aplicativo'],defaultId:0,noLink:true}).catch(()=>{}).finally(()=>{if(!failedWindow.isDestroyed())failedWindow.close();});
  });
  await win.loadURL(ORIGIN);
  if (smoke) await runSmoke();
  else if(quality){const {runQuality}=require('./quality-run.cjs');const result=await runQuality({app,win,store,dialog,startTime,quick:quickQuality,startupOnly,requestedAssets,tempProfile,editorLab,structureLab,epubEditor});console.log('MR_QUALITY_JSON '+JSON.stringify(result));store.close();store=null;app.exit(result.complete?0:1);}
}
async function runSmoke(){

  const checks=[];
  const run=async code=>{try{return await win.webContents.executeJavaScript(code);}catch(e){console.error("SMOKE_JS_FAILED",code);throw e;}};
  const check=async(id,fn)=>{try{await fn();checks.push({id,status:'PASS'});console.log('SMOKE PASS '+id);}catch(e){checks.push({id,status:'FAIL',detail:String(e.message).slice(0,200)});console.error('SMOKE FAIL '+id,e.message);}};
  await check('janela_e_react',async()=>{
    assert.equal(win.webContents.getURL(),ORIGIN);
    for(let i=0;i<50;i++){
      if(await run("document.querySelector('h1')?.textContent")==='MarcialReader')break;
      await new Promise(ok=>setTimeout(ok,100));
    }
    assert.equal(await run("document.querySelector('h1')?.textContent"),'MarcialReader');
    assert.equal(await run("document.querySelector('[data-testid=stage]')?.textContent"),'Interface principal 0.9.0');
  });
  const startupReadyMs=Math.round((performance.now()-startTime)*100)/100;
  await check('motores_nao_carregados_no_inicio',async()=>{
    assert.ok(![...requestedAssets].some(n=>/assets\/(?:pdf-module-|pdf-engine-|pdf-export-|epub-module-|pdf\.worker|mr-organizer)/.test(n)));
  });
  await check('renderer_isolado_api_minima',async()=>{
    assert.equal(await run("typeof require==='undefined' && typeof process==='undefined' && Object.keys(window.marcialReader).sort().join(',')==='addLibrary,addStudy,aiGenCancel,aiGenRun,aiGenStatus,aiMaterialCatalog,aiMaterialClear,aiMaterialExport,aiMaterialRun,aiSearch,aiSemanticCancel,aiSemanticSearch,aiSemanticStatus,aiStatus,aiStudyCatalog,aiStudyClear,aiStudyCopy,aiStudyExport,aiStudyRun,backupData,cancelOpen,catalog,changeEpubMarks,changeLibraryOrganization,choosePdfImages,clearHistory,compareExport,convertPdf,createBlankPdf,createImagePdf,editorLabCancel,editorLabRun,editorLabSave,epubEditorCancel,epubEditorPrepare,epubEditorSave,exportNotebook,externalPending,formLab,libraryMetadata,libraryOrganization,listEpubMarks,listHistory,listLibrary,listNotebook,listStudy,loadEpubState,loadPdfView,loadPreferences,ocrBatchCancel,ocrBatchCatalog,ocrBatchClear,ocrBatchSave,ocrBatchScanner,ocrBatchStart,ocrBatchStatus,ocrCancel,ocrPdfCancel,ocrPdfPreview,ocrPdfRun,ocrPdfSave,ocrPrepCancel,ocrPrepPreview,ocrPrepRun,ocrPreview,ocrRun,ocrStatus,officeChoose,officeClear,officeExport,officeImport,openDocuments,openDroppedDocuments,openExternal,openHistory,openLibrary,openPdf,pipelineCancel,pipelinePreview,pipelineStart,pipelineStatus,printPdf,protectPdf,readPdfImage,recordReading,releasePdf,releasePdfImages,removeLibrary,removeStudy,sanitizePdf,saveAnnotatedCopy,saveEpubState,saveOrganizedCopy,savePdfView,savePreferences,signPdf,structureCancel,structurePrepare,structureSave,updateStudy,validateSignature'"),true);
    for(const k of ['contextIsolation','sandbox','nodeIntegration','webSecurity','webviewTag'])assert.equal(win.webContents.getLastWebPreferences()[k],webPreferences[k],k);
  });
  await check('arquivos_restritos',async()=>{
    const r=await ses.fetch('marcialreader://app/assets/nao-existe.js');
    assert.equal(r.status,404);
    await assert.rejects(ses.fetch('marcialreader://app/package.json'));
  });
  await check('popup_negado',async()=>{
    assert.equal(await run("window.open('marcialreader://app/index.html')===null"),true);
    assert.equal(BrowserWindow.getAllWindows().length,1);
  });
  await check('rede_local_bloqueada',async()=>{
    let hits=0;
    const server=http.createServer((_q,r)=>{hits++;r.end('controle');});
    await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
    try{
      const url='http://127.0.0.1:'+server.address().port+'/';
      await new Promise((ok,fail)=>{const q=http.get(url,r=>{r.resume();r.on('end',ok);});q.on('error',fail);q.setTimeout(3000,()=>q.destroy(Error('timeout')));});
      assert.equal(hits,1);
      assert.equal(await run('fetch('+JSON.stringify(url)+').then(()=>false,()=>true)'),true);
      await assert.rejects(ses.fetch(url));
      assert.equal(hits,1);
    }finally{server.closeAllConnections();await new Promise(ok=>server.close(ok));}
  });
  const expect = async(code,expected,attempts=160)=>{
    for(let i=0;i<attempts;i++){
      if((await run(code))===expected)return;
      await new Promise(ok=>setTimeout(ok,50));
    }
    assert.equal(await run(code),expected,code);
  };
  const click = async(id)=>run("document.querySelector('[data-testid="+id+"]')?.click()");
  const present = id=>"!!document.querySelector('[data-testid="+id+"]')";
  const chooseLayout = async value=>{
    await expect(present('pdf-layout'),true);
    await run("(()=>{const e=document.querySelector('[data-testid=pdf-layout]');e.value="+JSON.stringify(value)+";e.dispatchEvent(new Event('change',{bubbles:true}));})()");
    await expect("document.querySelector('[data-testid=pdf-layout]')?.value",value);
  };
  // Older scenarios target single-page mode explicitly. New default is exercised
  // separately below; do not alter previously open tabs or saved fit/zoom.
  const openSingle = async()=>{
    const before=await run("Array.from(document.querySelectorAll('.tab-pair .tab')).map(e=>e.dataset.testid)");
    await click('quick-open');
    await expect("!document.querySelector('.open-notice[role=status]')",true);
    const active=await run("document.querySelector('.tab-pair.active .tab')?.dataset.testid||null");
    const added=await run("Array.from(document.querySelectorAll('.tab-pair .tab')).map(e=>e.dataset.testid)");
    for(const id of added.filter(id=>!before.includes(id))){
      await click(id);await expect("document.querySelector('.tab-pair.active .tab')?.dataset.testid",id);
      if(await run(present('pdf-layout')))await chooseLayout('single');
    }
    if(active)await click(active);
  };
  const key = async(k,repeat=false)=>run("window.dispatchEvent(new KeyboardEvent('keydown',{key:"+JSON.stringify(k)+",repeat:"+repeat+",bubbles:true,cancelable:true}))");
  await check('tema_claro_noturno',async()=>{
    await expect("document.documentElement.dataset.theme",'light');
    await click('theme');await expect("document.documentElement.dataset.theme",'dark');
    await click('theme');await expect("document.documentElement.dataset.theme",'light');
  });
  await check('f7_f8_independentes',async()=>{
    await key('F7');await expect(present('space-panel'),false);await expect(present('upper-bars'),true);
    await key('F8');await expect(present('upper-bars'),false);await expect(present('space-panel'),false);
    await key('F8',true);await expect(present('upper-bars'),false);
    await click('toggle-panel');await expect(present('space-panel'),true);await expect(present('upper-bars'),false);
    await click('toggle-toolbar');await expect(present('upper-bars'),true);await expect(present('space-panel'),true);
  });
  await check('compactar_e_expandir',async()=>{
    await expect("document.querySelector('[data-testid=shell]').classList.contains('compact')",true);
    await click('toggle-compact');await expect("document.querySelector('[data-testid=shell]').classList.contains('expanded')",true);
    await click('toggle-compact');await expect("document.querySelector('[data-testid=shell]').classList.contains('compact')",true);
  });
  await check('abas_limite_e_selecao',async()=>{
    for(let i=1;i<=5;i++){await click('new-area');await expect(present('area-'+i),true);}
    await expect("document.querySelector('[data-testid=new-area]').disabled",true);
    await click('area-2');await expect("document.querySelector('h1').textContent",'Área 2');
    await click('home-tab');await expect("document.querySelector('h1').textContent",'MarcialReader');
  });
  await check('menu_contextual_e_fechamento',async()=>{
    await run("document.querySelector('[data-testid=area-3]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2}))");
    await expect(present('context-menu'),true);
    await key('Escape');await expect(present('context-menu'),false);
    await run("document.querySelector('[data-testid=area-3]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2}))");
    await expect(present('context-menu'),true);
    await run("Array.from(document.querySelectorAll('[data-testid=context-menu] button')).find(b=>b.textContent==='Fechar outras abas').click()");
    await expect(present('area-3'),true);await expect(present('area-2'),false);
    await expect("document.querySelector('h1').textContent",'Área 3');
    await run("document.querySelector('[aria-label=\"Fechar Área 3\"]').click()");
    await expect("document.querySelector('h1').textContent",'MarcialReader');
    await click('new-area');await expect(present('area-6'),true);
    await click('new-area');await expect(present('area-7'),true);
    await run("document.querySelector('[data-testid=area-6]').dispatchEvent(new KeyboardEvent('keydown',{key:'F10',shiftKey:true,bubbles:true,cancelable:true}))");
    await expect(present('context-menu'),true);
    await run("Array.from(document.querySelectorAll('[data-testid=context-menu] button')).find(b=>b.textContent==='Fechar esta aba').click()");
    await expect(present('area-6'),false);await expect(present('area-7'),true);
    await run("document.querySelector('[data-testid=area-7]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2}))");
    await expect(present('context-menu'),true);
    await run("document.querySelector('[data-testid=workspace]').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))");
    await expect(present('context-menu'),false);
    await run("document.querySelector('[data-testid=area-7]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2}))");
    await expect(present('context-menu'),true);
    await run("Array.from(document.querySelectorAll('[data-testid=context-menu] button')).find(b=>b.textContent==='Fechar todas as abas').click()");
    await expect(present('area-7'),false);await expect("document.querySelector('h1').textContent",'MarcialReader');
  });
  await check('preferencias_apos_recarregar',async()=>{
    await click('theme');await expect("document.documentElement.dataset.theme",'dark');
    await click('toggle-panel');await expect(present('space-panel'),false);
    await click('toggle-toolbar');await expect(present('upper-bars'),false);
    await click('toggle-compact');await expect("document.querySelector('[data-testid=shell]').classList.contains('expanded')",true);
    await win.loadURL(ORIGIN);
    await expect(present('shell'),true);
    await expect("document.documentElement.dataset.theme",'dark');
    await expect(present('space-panel'),false);await expect(present('upper-bars'),false);
    await expect("document.querySelector('[data-testid=shell]').classList.contains('expanded')",true);
    await click('toggle-toolbar');await expect(present('upper-bars'),true);
    await click('toggle-panel');await expect(present('space-panel'),true);
    await click('theme');await expect("document.documentElement.dataset.theme",'light');
    await click('toggle-compact');await expect("document.querySelector('[data-testid=shell]').classList.contains('compact')",true);
    for(let i=0;i<60&&!store.getPreferences()?.compact;i++)await new Promise(ok=>setTimeout(ok,50));
  });
  await check('sqlite_e_migracao',async()=>{
    assert.equal(store.integrity(),true);
    assert.match(store.version(),/^3\./);
    assert.deepEqual(store.getPreferences(),DEFAULTS);
    const legacy={...DEFAULTS,theme:'dark'};
    assert.deepEqual(store.initPreferences(legacy),DEFAULTS);
  });
  await check('ipc_rejeita_payload',async()=>{
    const result=await run("marcialReader.savePreferences({theme:'dark',panel:true,toolbar:true,compact:true,path:'C:/teste'})");
    assert.equal(result.ok,false);
    assert.deepEqual(store.getPreferences(),DEFAULTS);
  });
  await check('ipc_outro_renderer_negado',async()=>{
    const foreign=new BrowserWindow({show:false,webPreferences:{...webPreferences,partition,preload:join(__dirname,'../preload/preload.cjs')}});
    try{
      await foreign.loadURL(ORIGIN);
      const result=await foreign.webContents.executeJavaScript("marcialReader.savePreferences({theme:'dark',panel:true,toolbar:true,compact:true})");
      assert.equal(result.ok,false);
      assert.deepEqual(store.getPreferences(),DEFAULTS);
    }finally{foreign.destroy();}
  });
  await check('servico_caderno_sintetico',async()=>{
    const doc=store.registerDocument({fingerprint:'a'.repeat(64),title:'Exemplo sintético',format:'pdf'});
    const common={documentId:doc.id,type:'highlight',color:'yellow',quote:'Trecho de revisão',note:'',tag:'estudo'};
    const key=store.addAnnotation({...common,anchor:{page:2,rects:[[.1,.2,.8,.25]]}});
    assert.equal(store.listAnnotations(doc.id,{color:'yellow'})[0].id,key);
    assert.match(store.exportStudy(doc.id),/Página 2/);
    assert.equal(store.removeAnnotation(doc.id,key),true);
    assert.equal(store.listAnnotations(doc.id).length,0);
  });
  const fixtureA=join(__dirname,'../../resources/fixtures/estudo_A.pdf');
  const fixtureB=join(__dirname,'../../resources/fixtures/estudo_B.pdf');
  const originalDialog=dialog.showOpenDialog;
  const hashes=[fixtureA,fixtureB].map(p=>fs.readFileSync(p).toString('base64'));
  dialog.showOpenDialog=async(_w,options)=>{assert.ok(options.properties.includes('multiSelections'));return {canceled:false,filePaths:[fixtureA,fixtureB]};};
  await check('pdf_real_abertura_multipla_e_texto',async()=>{
    await openSingle();
    await expect("document.querySelectorAll('.tab-pair').length",2);
    await expect("document.querySelector('[data-testid=pdf-paper]')?.dataset.ready",'true');
    await expect("document.querySelector('[data-testid=pdf-text]')?.textContent?.includes('termo comum')",true);
    await expect("document.querySelector('[data-testid=pdf-pagination]')?.textContent",' / 2');
    await click('pdf-actual-size');
    await run("document.querySelectorAll('.tab-pair .tab')[0].click()");await expect(present('pdf-paper'),true);await click('pdf-actual-size');
    await run("document.querySelectorAll('.tab-pair .tab')[1].click()");await expect("document.querySelector('[data-testid=pdf-zoom]').textContent",'100%');
  });
  await check('pdf_sumario_e_estado_independente',async()=>{
    await click('pdf-toc');await expect(present('outline-0'),true);
    await click('outline-0');await expect("document.querySelector('[data-testid=pdf-page]').value",'2');
    await click('pdf-zoom-in');await expect("document.querySelector('[data-testid=pdf-zoom]').textContent",'110%');
    await run("document.querySelectorAll('.tab-pair .tab')[0].click()");
    await expect("document.querySelector('[data-testid=pdf-page]').value",'1');
    await expect("document.querySelector('[data-testid=pdf-zoom]').textContent",'100%');
    await run("document.querySelectorAll('.tab-pair .tab')[1].click()");
    await expect("document.querySelector('[data-testid=pdf-page]').value",'2');
    await expect("document.querySelector('[data-testid=pdf-zoom]').textContent",'110%');
  });
  await check('pesquisa_dois_pdfs_e_navegacao',async()=>{
    await click('quick-search');
    await expect(present('search-panel'),true);
    await run("(()=>{const e=document.querySelector('[data-testid=search-query]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'termo comum');e.dispatchEvent(new Event('input',{bubbles:true}));})()");
    await expect("document.querySelector('[data-testid=search-submit]').disabled",false);
    await click('search-submit');await expect(present('search-hit-1'),true);
    await expect("document.querySelector('[data-testid=search-hit-0]').textContent.includes('estudo_A.pdf · p. 2')",true);
    await expect("document.querySelector('[data-testid=search-hit-1]').textContent.includes('estudo_B.pdf · p. 1')",true);
    await click('search-hit-0');await expect("document.querySelector('[data-testid=pdf-page]').value",'2');
    await expect("document.querySelector('.tab-pair.active .tab').textContent",'estudo_A.pdf');
    await expect("!!document.querySelector('.textLayer .search-mark')",true);
  });
  await check('pesquisa_documento_atual',async()=>{
    await run("(()=>{const e=document.querySelector('[data-testid=search-scope]');e.value='current';e.dispatchEvent(new Event('change',{bubbles:true}));})()");
    await click('search-submit');await expect(present('search-hit-0'),true);
    await expect(present('search-hit-1'),false);
    await expect("document.querySelector('[data-testid=search-hit-0]').textContent.includes('estudo_A.pdf · p. 2')",true);
  });
  await check('pdf_papel_escuro_e_original_preservado',async()=>{
    await click('pdf-dark');await expect("document.querySelector('[data-testid=pdf-paper]').dataset.dark",'true');
    await click('pdf-dark');await expect("document.querySelector('[data-testid=pdf-paper]').dataset.dark",'false');
    assert.deepEqual([fixtureA,fixtureB].map(p=>fs.readFileSync(p).toString('base64')),hashes);
  });
  await check('pdf_cancelamento_e_fechamento',async()=>{
    dialog.showOpenDialog=async()=>({canceled:true,filePaths:[]});
    await openSingle();await expect("document.querySelectorAll('.tab-pair').length",2);
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");
    await expect("document.querySelectorAll('.tab-pair').length",0);
    await expect("document.querySelector('h1').textContent",'MarcialReader');
  });
  await check('pdf_cinco_abas_e_reabertura',async()=>{
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[fixtureA,fixtureB]});
    for(let i=1;i<=3;i++){await openSingle();await expect("document.querySelectorAll('.tab-pair').length",Math.min(i*2,5));await expect("document.querySelector('[data-testid=pdf-paper]')?.dataset.ready",'true');}
    await expect("document.querySelector('[data-testid=quick-open]').disabled",true);
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");
    await expect("document.querySelectorAll('.tab-pair').length",0);
    await openSingle();await expect("document.querySelectorAll('.tab-pair').length",2);
    await expect("document.querySelector('[data-testid=pdf-paper]')?.dataset.ready",'true');
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");
    await expect("document.querySelectorAll('.tab-pair').length",0);
  });
  const epub2=join(__dirname,'../../resources/fixtures/MarcialReader_teste_epub2.epub');
  const epub3=join(__dirname,'../../resources/fixtures/MarcialReader_teste_epub3.epub');
  const hostile=join(__dirname,'../../resources/fixtures/epub_conteudo_ativo_teste.epub');
  const invalid=join(__dirname,'../../resources/fixtures/invalido.epub');
  const badPath=join(__dirname,'../../resources/fixtures/caminho_invalido.epub');
  const bookHashes=[epub2,epub3,hostile].map(p=>fs.readFileSync(p).toString('base64'));
  const selectTab=async name=>run("Array.from(document.querySelectorAll('.tab-pair .tab')).find(e=>e.textContent==="+JSON.stringify(name)+")?.click()");
  const selectValue=async(id,value)=>run("(()=>{const e=document.querySelector('[data-testid="+id+"]');e.value="+JSON.stringify(String(value))+";e.dispatchEvent(new Event('change',{bubbles:true}));})()");
  const bookText="document.querySelector('[data-testid=epub-content]')?.textContent??''";
  const idx="document.querySelector('[data-testid=epub-section]')?.textContent??''";
  const glob="document.querySelector('[data-testid=epub-global]')?.textContent??''";
  await check('epub2_epub3_pdf_abertos_juntos',async()=>{
    dialog.showOpenDialog=async(_w,o)=>{assert.ok(o.filters[0].extensions.includes('epub'));return {canceled:false,filePaths:[epub2,fixtureA,epub3]};};
    await openSingle();await expect("document.querySelectorAll('.tab-pair').length",3);
    await expect(present('epub-reader'),true);
    await expect("("+bookText+").includes('Introdução')",true);
    await expect(present('epub-toc-2'),true);
    await expect("document.querySelector('[data-testid=epub-content] img')?.naturalWidth>0",true);
    await selectTab('MarcialReader_teste_epub2.epub');await expect(present('epub-reader'),true);await expect(present('epub-toc-2'),true);
    await selectTab('estudo_A.pdf');await expect(present('pdf-paper'),true);await expect("document.querySelector('[data-testid=pdf-paper]')?.dataset.ready",'true');
    await selectTab('MarcialReader_teste_epub3.epub');await expect(present('epub-reader'),true);
  });
  await check('epub_sumario_paginacao_e_teclas',async()=>{
    await click('epub-toc-1');await expect("("+bookText+").includes('Capítulo 1')",true);
    await expect("("+idx+").startsWith('Seção: 1/')",true);
    await expect("Number(("+idx+").split('/')[1])>1",true);
    await click('epub-next');await expect("("+idx+").startsWith('Seção: 2/')",true);
    await expect("document.querySelector('[data-testid=epub-viewport]').scrollLeft>0",true);
    await key('ArrowUp');await expect("("+idx+").startsWith('Seção: 1/')",true);
    await key('ArrowDown');await expect("("+idx+").startsWith('Seção: 2/')",true);
    await click('epub-prev');await expect("("+idx+").startsWith('Seção: 1/')",true);
    await run("document.querySelector('[data-testid=epub-viewport]').dispatchEvent(new WheelEvent('wheel',{deltaY:120,bubbles:true,cancelable:true}))");
    await expect("("+idx+").startsWith('Seção: 2/')",true);
  });
  await check('epub_tipografia_papeis_e_total_virtual',async()=>{
    const total=await run("("+glob+").split('/')[1]");
    await selectValue('epub-font',52);await expect("document.querySelector('[data-testid=epub-content]').style.fontSize",'52pt');
    await expect("document.querySelector('[data-testid=epub-font-up]').disabled",true);
    await selectValue('epub-family','arial');await expect("document.querySelector('[data-testid=epub-content]').style.fontFamily.includes('Arial')",true);
    await selectValue('epub-margin',64);await expect("document.querySelector('[data-testid=epub-paper]').style.padding",'12px 64px');
    await selectValue('epub-line',2);await expect("document.querySelector('[data-testid=epub-content]').style.lineHeight",'2');
    for(const paper of ['sepia','dark','light','dark']){await selectValue('epub-paper-select',paper);await expect("document.querySelector('[data-testid=epub-paper]').dataset.paper",paper);}
    await expect("("+glob+").split('/')[1]",total);
    await click('epub-font-down');await expect("document.querySelector('[data-testid=epub-font]').value",'50');
    await new Promise(ok=>setTimeout(ok,150));
    await run("document.querySelector('[data-testid=epub-viewport]').dispatchEvent(new WheelEvent('wheel',{deltaY:-120,ctrlKey:true,bubbles:true,cancelable:true}))");
    await expect("document.querySelector('[data-testid=epub-font]').value",'52');
    await selectValue('epub-font',18);
  });
  await check('epub_f7_f8_e_abas_independentes',async()=>{
    await key('F7');await expect(present('epub-toc'),false);await expect(present('space-panel'),false);
    await key('F8');await expect(present('epub-tools'),false);await expect(present('upper-bars'),false);
    await key('F7');await expect(present('epub-toc'),true);await expect(present('upper-bars'),false);
    await key('F8');await expect(present('epub-tools'),true);
    await click('epub-toc-2');await expect("("+bookText+").includes('Capítulo 2')",true);
    await selectTab('MarcialReader_teste_epub2.epub');await expect("document.querySelector('[data-testid=epub-font]').value",'12');await expect("document.querySelector('[data-testid=epub-paper]').dataset.paper",'light');
    await selectTab('MarcialReader_teste_epub3.epub');await expect("("+bookText+").includes('Capítulo 2')",true);await expect("document.querySelector('[data-testid=epub-font]').value",'18');
  });
  await check('epub_reabertura_preferencias_sqlite',async()=>{
    await run("Array.from(document.querySelectorAll('.close-tab')).find(e=>e.getAttribute('aria-label')==='Fechar MarcialReader_teste_epub3.epub').click()");
    await expect("document.querySelectorAll('.tab-pair').length",2);
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[epub3]});
    await openSingle();await expect("document.querySelectorAll('.tab-pair').length",3);
    await expect("("+bookText+").includes('Capítulo 2')",true);await expect("document.querySelector('[data-testid=epub-font]').value",'18');await expect("document.querySelector('[data-testid=epub-family]').value",'arial');await expect("document.querySelector('[data-testid=epub-paper]').dataset.paper",'dark');await expect("document.querySelector('[data-testid=epub-margin]').value",'64');
  });
  await check('epub_conteudo_ativo_bloqueado_e_invalidos',async()=>{
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[invalid,badPath,hostile]});
    await openSingle();await expect("document.querySelectorAll('.tab-pair').length",4);
    await expect("("+bookText+").includes('MARCADOR_SEGURO')",true);
    await expect("document.querySelectorAll('[data-testid=epub-content] script,[data-testid=epub-content] iframe,[data-testid=epub-content] svg,[data-testid=epub-content] [onclick]').length",0);
    await expect("window.mrEpubExecuted===undefined",true);
    await expect("Array.from(document.querySelectorAll('[data-testid=epub-content] img')).every(e=>e.src.startsWith('blob:'))",true);
    await expect("document.querySelector('.open-notice')?.textContent.includes('invalido.epub')",true);
    assert.deepEqual([epub2,epub3,hostile].map(p=>fs.readFileSync(p).toString('base64')),bookHashes);
  });
  await check('busca_pdf_preservada_no_workspace_misto',async()=>{
    await selectTab('estudo_A.pdf');await expect(present('pdf-paper'),true);
    if(!await run(present('search-panel')))await click('quick-search');
    await selectValue('search-scope','all');
    await run("(()=>{const e=document.querySelector('[data-testid=search-query]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'termo comum');e.dispatchEvent(new Event('input',{bubbles:true}));})()");
    await expect("document.querySelector('[data-testid=search-submit]').disabled",false);
    await click('search-submit');await expect(present('search-hit-0'),true);await expect(present('search-hit-1'),false);
    await expect("document.querySelector('[data-testid=search-hit-0]').textContent.includes('estudo_A.pdf · p. 2')",true);
  });
  await check('cinco_abas_mistas_e_fechamento',async()=>{
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[fixtureB,fixtureA]});
    await openSingle();await expect("document.querySelectorAll('.tab-pair').length",5);
    await expect("document.querySelector('[data-testid=quick-open]').disabled",true);
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");
    await expect("document.querySelectorAll('.tab-pair').length",0);
    await expect("document.querySelector('h1').textContent",'MarcialReader');
    // Recarregar a janela e reabrir pelo mesmo conteúdo: preferência/posição vêm do SQLite.
    await win.loadURL(ORIGIN);await expect(present('shell'),true);
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[epub3]});
    await openSingle();await expect(present('epub-reader'),true);
    await expect("("+bookText+").includes('Capítulo 2')",true);await expect("document.querySelector('[data-testid=epub-font]').value",'18');
    await run("document.querySelector('.close-tab').click()");await expect("document.querySelectorAll('.tab-pair').length",0);
  });
  // Real Chromium text selection, geometry and storage in the isolated QA DB.
  await check('marca_texto_pdf_local_e_geometria',async()=>{
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[fixtureA]});
    await openSingle();await expect(present('pdf-paper'),true);
    await expect("document.querySelector('[data-testid=pdf-paper]').dataset.ready",'true');
    await expect("document.querySelectorAll('[data-testid=pdf-text] span').length>0",true);await click('pdf-actual-size');
    await expect("document.querySelector('[data-testid=pdf-paper]')?.dataset.ready==='true'&&document.querySelector('[data-testid=pdf-paper]')?.dataset.fit==='manual'",true);
    const pick="(()=>{const e=Array.from(document.querySelectorAll('[data-testid=pdf-text] span')).find(s=>s.textContent.trim().length>5);if(!e)return '';const r=document.createRange();r.selectNodeContents(e);const s=getSelection();s.removeAllRanges();s.addRange(r);return s.toString().trim();})()";
    const quote=await run(pick);assert.ok(quote.length>5);
    await click('study-highlight');await expect(present('study-list'),true);
    await expect("document.querySelector('.study-jump span')?.textContent",quote);
    await expect("document.querySelectorAll('.study-overlay [data-type=highlight]').length>0",true);
    const bounds=await run("Array.from(document.querySelectorAll('.study-overlay span')).map(e=>[e.style.left,e.style.top,e.style.width,e.style.height])");
    await click('pdf-zoom-in');await expect("document.querySelector('[data-testid=pdf-zoom]').textContent",'110%');
    await expect("document.querySelector('[data-testid=pdf-paper]').dataset.ready",'true');
    await expect("document.querySelectorAll('.study-overlay span').length>0",true);
    assert.deepEqual(await run("Array.from(document.querySelectorAll('.study-overlay span')).map(e=>[e.style.left,e.style.top,e.style.width,e.style.height])"),bounds);
    await click('pdf-next');await expect("document.querySelector('[data-testid=pdf-page]').value",'2');
    await expect("document.querySelector('[data-testid=pdf-paper]').dataset.ready",'true');
    await expect("document.querySelectorAll('.study-overlay span').length",0);
    await selectValue('study-color','green');
    assert.ok((await run(pick)).length>5);await click('study-underline');
    await expect("document.querySelectorAll('.study-overlay [data-type=underline][data-color=green]').length>0",true);
    await expect("document.querySelectorAll('[data-testid=study-jump]').length",2);
    await run("document.querySelectorAll('[data-testid=study-jump]')[0].click()");
    await expect("document.querySelector('[data-testid=pdf-page]').value",'1');
    await expect("document.querySelectorAll('.study-overlay [data-type=highlight]').length>0",true);
  });
  await check('marcações_persistencia_exclusao_e_isolamento',async()=>{
    const source=fs.readFileSync(fixtureA);
    await run("document.querySelector('.close-tab').click()");await expect("document.querySelectorAll('.tab-pair').length",0);
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[fixtureA,fixtureB]});
    await openSingle();await expect("document.querySelectorAll('.tab-pair').length",2);
    await expect("document.querySelector('[data-testid=study-toggle]')?.textContent",'Marcações (0)');
    await selectTab('estudo_A.pdf');await expect("document.querySelector('[data-testid=study-toggle]')?.textContent",'Marcações (2)');
    await click('study-toggle');await expect(present('study-list'),true);
    await expect("document.querySelectorAll('.study-overlay [data-type=highlight]').length>0",true);
    await click('toggle-panel');await expect(present('study-list'),false);
    await click('toggle-panel');await expect(present('study-list'),true);
    await click('toggle-toolbar');await expect(present('study-tools'),false);
    await click('toggle-toolbar');await expect(present('study-tools'),true);
    await run("document.querySelectorAll('[data-testid=study-remove]')[0].click()");
    await expect("document.querySelector('[data-testid=study-toggle]').textContent",'Marcações (1)');
    await expect("document.querySelectorAll('.study-overlay span').length",0);
    await run("document.querySelectorAll('[data-testid=study-remove]')[0].click()");
    await expect("document.querySelector('[data-testid=study-toggle]').textContent",'Marcações (0)');
    assert.deepEqual(fs.readFileSync(fixtureA),source);
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");
    await expect("document.querySelectorAll('.tab-pair').length",0);
  });
  await check('drop_falso_e_caminho_arbitrario_bloqueados',async()=>{
    const res=await run("window.marcialReader.openDroppedDocuments(1, ['C:/segredo.pdf'])");assert.equal(res.ok,false);
    await run("(()=>{const dt=new DataTransfer();dt.items.add(new File(['%PDF-1.4'],'fake.pdf'));window.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}));})()");
    await expect("document.querySelectorAll('.tab-pair').length",0);
    await expect("document.querySelector('.open-notice')?.textContent.includes('Arraste arquivos reais')",true);
  });
  await check('drop_misto_via_evento_nativo_chromium',async()=>{
    const debuggerApi=win.webContents.debugger;
    debuggerApi.attach('1.3');
    try{
      const data={items:[],files:[fixtureA,epub3],dragOperationsMask:1};
      const send=type=>debuggerApi.sendCommand('Input.dispatchDragEvent',{type,x:500,y:320,data});
      await send('dragEnter');await send('dragOver');await expect(present('drop-overlay'),true);
      await send('drop');await expect(present('drop-overlay'),false);
      await expect("document.querySelectorAll('.tab-pair').length",2);
      await expect(present('epub-reader'),true);
    }finally{debuggerApi.detach();}
    await selectTab('estudo_A.pdf');await expect(present('pdf-paper'),true);await chooseLayout('single');
    await expect("document.querySelector('[data-testid=pdf-paper]').dataset.ready",'true');
  });
  await check('ferramentas_ativas_tachado_e_desenhos',async()=>{
    await click('study-strikeout');
    await expect("document.querySelector('[data-testid=study-strikeout]').getAttribute('aria-pressed')",'true');
    const pick="(()=>{const e=Array.from(document.querySelectorAll('[data-testid=pdf-text] span')).find(s=>s.textContent.trim().length>5);const r=document.createRange();r.selectNodeContents(e);getSelection().removeAllRanges();getSelection().addRange(r);e.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,button:0}));})()";
    await run(pick);await expect("document.querySelector('[data-testid=study-toggle]').textContent",'Marcações (1)');
    await run(pick);await expect("document.querySelector('[data-testid=study-toggle]').textContent",'Marcações (2)');
    await expect("document.querySelector('[data-testid=study-strikeout]').getAttribute('aria-pressed')",'true');
    for(const [index,type] of ['freehand','arrow','rectangle','ellipse'].entries()){
      await click('study-'+type);await expect(present('study-draw-surface'),true);
      await run("(()=>{const e=document.querySelector('[data-testid=study-draw-surface]'),r=e.getBoundingClientRect();for(const [type,x,y] of [['pointerdown',.3,.25],['pointermove',.4,.28],['pointermove',.45,.34],['pointerup',.5,.4]])e.dispatchEvent(new PointerEvent(type,{bubbles:true,button:0,pointerId:1,clientX:r.left+x*r.width,clientY:r.top+y*r.height}));})()");
      await expect("document.querySelector('[data-testid=study-toggle]').textContent",'Marcações ('+(index+3)+')');
      await expect("!!document.querySelector('.study-overlay [data-type="+type+"]')",true);
    }
    await click('study-note');
    await run("(()=>{const e=document.querySelector('[data-testid=study-draw-surface]'),r=e.getBoundingClientRect();e.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,pointerId:2,clientX:r.left+.4*r.width,clientY:r.top+.6*r.height}));})()");
    await expect(present('study-note-editor'),true);
    await run("(()=>{const t=document.querySelector('[data-testid=study-note-text]');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(t,'Nota de revisão');t.dispatchEvent(new Event('input',{bubbles:true}));})()");
    await click('study-note-save');await expect("document.querySelector('[data-testid=study-toggle]').textContent",'Marcações (7)');
    await expect("!!document.querySelector('.study-overlay [data-type=note]')",true);
    await click('study-select');await expect(present('study-draw-surface'),false);
    await click('study-arrow');await click('toggle-toolbar');await expect(present('study-draw-surface'),false);
    await click('toggle-toolbar');await expect("document.querySelector('[data-testid=study-select]').getAttribute('aria-pressed')",'true');
  });
  await check('graficos_notas_reabertura_zoom_e_edicao',async()=>{
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");
    await expect("document.querySelectorAll('.tab-pair').length",0);
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[fixtureA]});
    await openSingle();await expect(present('study-tools'),true);
    await expect("document.querySelector('[data-testid=study-toggle]').textContent",'Marcações (7)');
    await click('study-toggle');await expect(present('study-list'),true);
    await expect("document.querySelector('.study-list').textContent.includes('Nota de revisão')",true);
    await click('pdf-zoom-in');await expect("document.querySelector('[data-testid=pdf-paper]').dataset.ready",'true');
    await expect("document.querySelectorAll('.study-overlay [data-mark-id]').length>=7",true);
    await run("Array.from(document.querySelectorAll('.study-item')).find(e=>e.textContent.includes('Nota de revisão')).querySelector('[data-testid=study-edit]').click()");
    await run("(()=>{const t=document.querySelector('[data-testid=study-edit-note]');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(t,'Nota atualizada');t.dispatchEvent(new Event('input',{bubbles:true}));})()");
    await click('study-edit-save');await expect("document.querySelector('.study-list').textContent.includes('Nota atualizada')",true);
    assert.equal(fs.readFileSync(fixtureA).toString('base64'),hashes[0]);
    await run("document.querySelector('.close-tab').click()");await expect("document.querySelectorAll('.tab-pair').length",0);
  });
  await check('mr022a_painel_visivel_com_meu_espaco_recolhido',async()=>{
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[fixtureA]});
    // Reproduz a preferência da janela do usuário: Meu Espaço recolhido.
    if(await run(present('space-panel')))await click('toggle-panel');
    await expect(present('space-panel'),false);
    await openSingle();await expect("document.querySelector('[data-testid=study-toggle]')?.textContent",'Marcações (7)');
    await expect(present('study-list'),false);
    await click('study-toggle');await expect(present('study-list'),true);
    await expect(present('space-panel'),false);
    await expect("document.querySelector('[data-testid=study-toggle]').getAttribute('aria-expanded')",'true');
    assert.equal(await run("(()=>{const r=document.querySelector('[data-testid=study-list]').getBoundingClientRect();return r.width>150&&r.left>=0&&r.right<=innerWidth&&r.height>100})()"),true);
    await click('study-toggle');await expect(present('study-list'),false);
    await click('study-toggle');await expect(present('study-list'),true);
    await click('toggle-toolbar');await expect(present('study-toggle-compact'),true);
    await click('study-toggle-compact');await expect(present('study-list'),false);
    await click('study-toggle-compact');await expect(present('study-list'),true);
    await click('toggle-toolbar');await expect(present('study-toggle'),true);
  });
  await check('mr022a_edita_nota_etiqueta_e_comentario_no_trecho',async()=>{
    const item=type=>"document.querySelector('.study-item[data-study-type="+type+"]')";
    const input=(id,value)=>run("(()=>{const t=document.querySelector('[data-testid="+id+"]');const proto=t.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(t,"+JSON.stringify(value)+");t.dispatchEvent(new Event('input',{bubbles:true}));})()");
    await run(item('note')+".querySelector('[data-testid=study-edit]').click()");await expect(present('study-edit-note'),true);
    await input('study-edit-note','Comentário atualizado com acentuação');
    await input('study-edit-tag','Revisão');
    await selectValue('study-edit-color','purple');
    await click('study-edit-save');
    await expect(item('note')+".textContent.includes('Comentário atualizado com acentuação')",true);
    await expect(item('note')+".textContent.includes('Etiqueta: Revisão')",true);
    await expect(item('note')+".textContent.includes('Roxo')",true);
    await run(item('strikeout')+".querySelector('[data-testid=study-edit]').click()");await expect(present('study-edit-note'),true);
    await input('study-edit-note','Comentário associado ao trecho');
    await input('study-edit-tag','Estudo');
    await click('study-edit-save');
    await expect(item('strikeout')+".textContent.includes('Comentário associado ao trecho')",true);
    await expect(item('strikeout')+".textContent.includes('Etiqueta: Estudo')",true);
    // Reabrir confirma persistência dos dados editados.
    await run("document.querySelector('.close-tab').click()");await expect("document.querySelectorAll('.tab-pair').length",0);
    await openSingle();await expect("document.querySelector('[data-testid=study-toggle]')?.textContent",'Marcações (7)');
    await click('study-toggle');await expect(present('study-list'),true);
    await expect(item('note')+".textContent.includes('Etiqueta: Revisão')",true);
    await expect(item('strikeout')+".textContent.includes('Comentário associado ao trecho')",true);
  });
  await check('mr022a_navega_entre_paginas_foco_e_exclusao_individual',async()=>{
    await click('pdf-next');await expect("document.querySelector('[data-testid=pdf-page]').value",'2');
    await expect("document.querySelector('[data-testid=pdf-paper]').dataset.renderPage",'2');
    const pick="(()=>{const e=Array.from(document.querySelectorAll('[data-testid=pdf-text] span')).find(s=>s.textContent.trim().length>5);const r=document.createRange();r.selectNodeContents(e);getSelection().removeAllRanges();getSelection().addRange(r);})()";
    await run(pick);await click('study-highlight');
    await expect("document.querySelector('[data-testid=study-toggle]').textContent",'Marcações (8)');
    const arrow="document.querySelector('.study-item[data-study-type=arrow]')";
    const target=await run(arrow+".dataset.studyId");
    await run(arrow+".querySelector('[data-testid=study-jump]').click()");
    await expect("document.querySelector('[data-testid=pdf-paper]').dataset.renderPage",'1');
    await expect(present('study-focus'),true);
    await expect(arrow+".dataset.selected",'true');
    await run("document.querySelector('.study-item[data-study-type=highlight]').querySelector('[data-testid=study-jump]').click()");
    await expect("document.querySelector('[data-testid=pdf-paper]').dataset.renderPage",'2');
    await expect(present('study-focus'),true);
    await run(arrow+".querySelector('[data-testid=study-remove]').click()");
    await expect("document.querySelector('[data-testid=study-toggle]').textContent",'Marcações (7)');
    await expect("Array.from(document.querySelectorAll('[data-study-id]')).some(e=>e.dataset.studyId==="+JSON.stringify(target)+")",false);
    await expect("!!document.querySelector('.study-item[data-study-type=note]')",true);
    assert.equal(fs.readFileSync(fixtureA).toString('base64'),hashes[0]);
    await run("document.querySelector('.close-tab').click()");await expect("document.querySelectorAll('.tab-pair').length",0);
    await click('toggle-panel');await expect(present('space-panel'),true);
  });
  const originalSave=dialog.showSaveDialog;
  await check('caderno_global_filtros_pdfs_fechados',async()=>{
    await click('quick-notebook');await expect(present('notebook'),true);
    await expect("document.querySelector('[data-testid=notebook-count]')?.textContent",'7 de 7 marcações');
    await expect("document.querySelectorAll('[data-testid=notebook-go]:disabled').length",7);
    await selectValue('notebook-tag','Estudo');await expect("document.querySelector('[data-testid=notebook-count]')?.textContent",'1 de 7 marcações');
    await selectValue('notebook-color','yellow');await expect("document.querySelector('[data-testid=notebook-count]')?.textContent",'1 de 7 marcações');
    await selectValue('notebook-group','tag');await expect("document.querySelector('.notebook-group h2')?.textContent",'Estudo (1)');
    await run("(()=>{const t=document.querySelector('[data-testid=notebook-query]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(t,'comentario associado');t.dispatchEvent(new Event('input',{bubbles:true}));})()");
    await expect("document.querySelector('[data-testid=notebook-count]')?.textContent",'1 de 7 marcações');
  });
  await check('caderno_exporta_txt_md_docx_pdf_sem_sobrescrita',async()=>{
    for(const format of ['txt','md','docx','pdf']){
      const output=join(tempProfile,'caderno.'+format);
      dialog.showSaveDialog=async()=>({canceled:false,filePath:output});
      await selectValue('notebook-format',format);await click('notebook-export');
      await expect("document.querySelector('[data-testid=notebook-status]')?.textContent",'1 marcações exportadas: caderno.'+format);
      const bytes=fs.readFileSync(output);assert.ok(bytes.length>100);
      if(format==='txt'||format==='md')assert.match(bytes.toString(),/Comentário associado ao trecho/);
      if(format==='docx')assert.equal(bytes.readUInt32LE(0),0x04034b50);
      if(format==='pdf')assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
      await click('notebook-export');await expect("document.querySelector('[data-testid=notebook-status]')?.textContent.includes('Arquivo já existe')",true);
      assert.deepEqual(fs.readFileSync(output),bytes);
    }
    dialog.showSaveDialog=async()=>({canceled:true});await click('notebook-export');
    await expect("document.querySelector('[data-testid=notebook-status]')?.textContent",'Exportação cancelada.');
    await click('notebook-close');await expect(present('notebook'),false);
  });
  await check('caderno_navegacao_para_marcacao_aberta',async()=>{
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[fixtureA]});
    await openSingle();await expect(present('pdf-paper'),true);
    await click('export-marks');await expect(present('notebook'),true);
    await expect("document.querySelector('[data-testid=notebook-count]')?.textContent",'7 de 7 marcações');
    await expect("document.querySelectorAll('[data-testid=notebook-go]:disabled').length",0);
    await run("Array.from(document.querySelectorAll('[data-testid=notebook-row]')).find(e=>e.textContent.includes('Página 2')).querySelector('[data-testid=notebook-go]').click()");
    await expect(present('notebook'),false);await expect("document.querySelector('[data-testid=pdf-paper]')?.dataset.renderPage",'2');await expect(present('study-focus'),true);
  });
  await check('salvar_pdf_anotado_copia_reabre_e_preserva_original',async()=>{
    const output=join(tempProfile,'estudo_anotado.pdf');
    // Complement the remaining highlight, strikeout, pencil, ellipse, rectangle and note with underline and arrow.
    const pick="(()=>{const e=Array.from(document.querySelectorAll('[data-testid=pdf-text] span')).find(s=>s.textContent.trim().length>5);const r=document.createRange();r.selectNodeContents(e);getSelection().removeAllRanges();getSelection().addRange(r);})()";
    await run(pick);await click('study-underline');await expect("document.querySelector('[data-testid=study-toggle]')?.textContent",'Marcações (8)');
    await click('study-arrow');await expect(present('study-draw-surface'),true);
    await run("(()=>{const e=document.querySelector('[data-testid=study-draw-surface]'),r=e.getBoundingClientRect();for(const [type,x,y] of [['pointerdown',.3,.25],['pointermove',.4,.3],['pointerup',.5,.4]])e.dispatchEvent(new PointerEvent(type,{bubbles:true,button:0,pointerId:1,clientX:r.left+x*r.width,clientY:r.top+y*r.height}));})()");
    await expect("document.querySelector('[data-testid=study-toggle]')?.textContent",'Marcações (9)');
    dialog.showSaveDialog=async()=>({canceled:false,filePath:output});
    await click('save-pdf-copy');
    await expect("document.querySelector('.open-notice')?.textContent.includes('Cópia PDF anotada salva')",true);
    const bytes=fs.readFileSync(output),original=fs.readFileSync(fixtureA);
    assert.ok(bytes.length>original.length);assert.deepEqual(bytes.subarray(0,original.length),original);
    assert.equal(original.toString('base64'),hashes[0]);
    dialog.showSaveDialog=async()=>({canceled:false,filePath:fixtureA});await click('save-pdf-copy');await expect("document.querySelector('.open-notice')?.textContent.includes('já existe')",true);
    assert.deepEqual(fs.readFileSync(fixtureA),original);
    // Reopen using the actual reader, verifying embedded appearance (local study DB is still empty for the new revision).
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[output]});
    await openSingle();await expect("document.querySelectorAll('.tab-pair').length",2);
    await expect("document.querySelector('[data-testid=study-toggle]')?.textContent",'Marcações (0)');
    await expect("document.querySelector('[data-testid=pdf-paper]')?.dataset.ready",'true');
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");
    await expect("document.querySelectorAll('.tab-pair').length",0);
  });
  await check('salvar_pdf_protegido_bloqueado',async()=>{
    const protectedPdf=join(__dirname,'../../resources/fixtures/estudo_protegido.pdf'),source=fs.readFileSync(protectedPdf);
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[protectedPdf]});
    await openSingle();await expect(present('pdf-paper'),true);
    await expect("document.querySelector('[data-testid=pdf-paper]')?.dataset.ready",'true');
    const pick="(()=>{const e=Array.from(document.querySelectorAll('[data-testid=pdf-text] span')).find(s=>s.textContent.trim().length>5);const r=document.createRange();r.selectNodeContents(e);getSelection().removeAllRanges();getSelection().addRange(r);})()";
    await run(pick);await click('study-highlight');await expect("document.querySelector('[data-testid=study-toggle]')?.textContent",'Marcações (1)');
    let called=false;dialog.showSaveDialog=async()=>{called=true;return {canceled:true};};
    await click('save-pdf-copy');await expect("document.querySelector('.open-notice')?.textContent.includes('protegido')",true);
    assert.equal(called,false);assert.deepEqual(fs.readFileSync(protectedPdf),source);
    await run("document.querySelector('.close-tab').click()");await expect("document.querySelectorAll('.tab-pair').length",0);
  });
  dialog.showSaveDialog=originalSave;
  const scanFixture=join(__dirname,'../../resources/fixtures/estudo_rotacao.pdf');
  const scanBytes=fs.readFileSync(scanFixture);
  const paperExpr="document.querySelector('[data-testid=pdf-paper]')";
  const angle=async(offset,effective=offset)=>{await expect("("+paperExpr+"?.dataset.ready==='true'&&"+paperExpr+"?.dataset.viewRotation==='"+offset+"'&&"+paperExpr+"?.dataset.rotation==='"+effective+"')",true);};
  const dims="(()=>{const c=document.querySelector('[data-testid=pdf-paper] canvas');return c.width+'x'+c.height;})()";
  const corner="(()=>{const c=document.querySelector('[data-testid=pdf-paper] canvas'),d=c.getContext('2d').getImageData(20,20,1,1).data;return Array.from(d).slice(0,3).join(',');})()";
  await check('rotacao_pdf_digitalizado_quatro_angulos_pixels',async()=>{
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[scanFixture]});
    await openSingle();await click('pdf-actual-size');await angle(0);await expect(dims,'400x600');
    await expect(corner,'32,64,224');
    await expect("document.querySelector('[data-testid=pdf-status]').textContent.includes('Sem texto extraível')",true);
    await click('pdf-rotate-left');await angle(270);await expect(dims,'600x400');await expect(corner,'224,32,32');
    await click('pdf-rotate-left');await angle(180);await expect(dims,'400x600');await expect(corner,'32,176,32');
    await click('pdf-rotate-left');await angle(90);await expect(dims,'600x400');await expect(corner,'224,192,32');
    await click('pdf-rotate-right');await angle(180);
    await click('pdf-rotate-reset');await angle(0);await expect(dims,'400x600');
    assert.deepEqual(fs.readFileSync(scanFixture),scanBytes);
  });
  await check('rotacao_intrinseca_abas_zoom_paineis',async()=>{
    await click('pdf-next');await expect(paperExpr+"?.dataset.renderPage",'2');await angle(0,90);await expect(dims,'600x400');
    await click('pdf-rotate-left');await angle(270,0);await expect(dims,'400x600');
    await click('pdf-zoom-in');await expect(dims,'440x660');
    await click('pdf-dark');await expect(paperExpr+"?.dataset.dark",'true');
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[fixtureA]});
    await openSingle();await angle(0);
    await selectTab('estudo_rotacao.pdf');await angle(270,0);await expect(paperExpr+"?.dataset.renderPage",'2');await expect(dims,'440x660');await expect(paperExpr+"?.dataset.dark",'true');
    await key('F7');await key('F8');await expect(present('upper-bars'),false);await expect(present('pdf-rotate-left'),true);
    await click('pdf-rotate-right');await angle(0,90);await expect(dims,'660x440');
    await key('F8');await key('F7');await expect(present('upper-bars'),true);
    await selectTab('estudo_A.pdf');await angle(0);
    await click('pdf-rotate-reset');await angle(0);
    assert.deepEqual(fs.readFileSync(scanFixture),scanBytes);
  });
  await check('rotacao_texto_marcacoes_geometria_e_original',async()=>{
    // Select actual text at the legacy 100% scale and annotate while rotated.
    await click('pdf-actual-size');await angle(0);await expect("document.querySelector('[data-testid=pdf-zoom]').textContent",'100%');
    await click('pdf-rotate-right');await angle(90);
    const textBox="(()=>{const p=document.querySelector('[data-testid=pdf-paper]').getBoundingClientRect(),e=Array.from(document.querySelectorAll('[data-testid=pdf-text] span')).find(s=>s.textContent.trim().length>5),r=document.createRange();r.selectNodeContents(e);const b=r.getBoundingClientRect();getSelection().removeAllRanges();getSelection().addRange(r);return [(b.left-p.left)/p.width,(b.top-p.top)/p.height,b.width/p.width,b.height/p.height];})()";
    const rotatedBox=await run(textBox);assert.ok(rotatedBox.every(Number.isFinite));assert.ok(rotatedBox[0]>=0&&rotatedBox[1]>=0&&rotatedBox[0]+rotatedBox[2]<=1.01&&rotatedBox[1]+rotatedBox[3]<=1.01);
    const count=await run("Number(document.querySelector('[data-testid=study-toggle]').textContent.match(/[0-9]+/)[0])");
    await click('study-underline');await expect("document.querySelector('[data-testid=study-toggle]').textContent",'Marcações ('+(count+1)+')');
    const lastId=await run("Array.from(document.querySelectorAll('.study-item[data-study-type=underline]')).find(e=>e.textContent.includes('p. 1'))?.dataset.studyId");
    // StudyList may be collapsed via F7; use rendered DOM overlay instead if needed.
    const mark=lastId||await run("Array.from(document.querySelectorAll('.study-overlay [data-type=underline]')).at(-1)?.dataset.markId");
    assert.ok(mark);
    const marker="document.querySelector('.study-overlay [data-mark-id="+JSON.stringify(mark)+"]')";
    await expect("!!"+marker,true);
    const info="(()=>{const e="+marker+";return ['left','top','width','height'].map(k=>parseFloat(e.style[k])/100);})()";
    const before=await run(info);
    await expect("("+marker+"&&getComputedStyle("+marker+").borderLeftWidth)",'2px');
    await click('pdf-rotate-reset');await angle(0);await expect("!!"+marker,true);
    const after=await run(info);
    const near=(a,b)=>assert.ok(Math.abs(a-b)<.015,JSON.stringify({a,b,before,after}));
    near(before[0],1-after[1]-after[3]);near(before[1],after[0]);near(before[2],after[3]);near(before[3],after[2]);
    await expect("("+marker+"&&getComputedStyle("+marker+").borderBottomWidth)",'2px');
    const zeroBox=await run(textBox);
    for(let i=0;i<4;i++)near(after[i],zeroBox[i]);
    await click('pdf-rotate-left');await angle(270);await expect("("+marker+"&&getComputedStyle("+marker+").borderRightWidth)",'2px');
    await click('pdf-rotate-left');await angle(180);await expect("("+marker+"&&getComputedStyle("+marker+").borderTopWidth)",'2px');
    await click('pdf-rotate-reset');await angle(0);
    assert.equal(fs.readFileSync(fixtureA).toString('base64'),hashes[0]);
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await expect("document.querySelectorAll('.tab-pair').length",0);
  });
  const thumbsFixture=join(__dirname,'../../resources/fixtures/estudo_miniaturas.pdf'),thumbsOriginal=fs.readFileSync(thumbsFixture);
  const fitReady=mode=>"("+paperExpr+"?.dataset.ready==='true'&&"+paperExpr+"?.dataset.fit==='"+mode+"')";
  const pageFits="(()=>{const p=document.querySelector('[data-testid=pdf-paper]'),v=document.querySelector('.pdf-scroll'),s=getComputedStyle(v);return p.clientWidth<=v.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight)+1&&p.clientHeight<=v.clientHeight-parseFloat(s.paddingTop)-parseFloat(s.paddingBottom)+1;})()";
  const widthFits="(()=>{const p=document.querySelector('[data-testid=pdf-paper]'),v=document.querySelector('.pdf-scroll'),s=getComputedStyle(v);const w=v.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight);return p.clientWidth<=w&&p.clientWidth>=w-6;})()";
  await check('ajustes_automaticos_largura_pagina_rotacao',async()=>{
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[scanFixture]});await openSingle();await angle(0);
    await click('pdf-actual-size');await expect(fitReady('manual'),true);
    await selectValue('pdf-fit','width');await expect(fitReady('width'),true);await expect(widthFits,true);
    await selectValue('pdf-fit','page');await expect(fitReady('page'),true);await expect(pageFits,true);
    await click('pdf-rotate-left');await angle(270);await expect(pageFits,true);
    await click('pdf-next');await expect(paperExpr+"?.dataset.renderPage",'2');await angle(270,0);await expect(pageFits,true);
    await click('pdf-rotate-reset');await angle(0,90);await expect(pageFits,true);
    await click('pdf-actual-size');await expect(fitReady('manual'),true);await expect("document.querySelector('[data-testid=pdf-zoom]').textContent",'100%');await expect(dims,'600x400');
    await selectValue('pdf-fit','width');await expect(fitReady('width'),true);await expect(widthFits,true);
    await click('pdf-zoom-out');await expect(fitReady('manual'),true);await expect("document.querySelector('[data-testid=pdf-fit]').value",'manual');
    await selectValue('pdf-fit','page');await expect(fitReady('page'),true);
    await run("document.querySelector('.pdf-scroll').dispatchEvent(new WheelEvent('wheel',{ctrlKey:true,deltaY:-100,bubbles:true,cancelable:true}))");await expect(fitReady('manual'),true);
    assert.deepEqual(fs.readFileSync(scanFixture),scanBytes);
  });
  await check('ajuste_responde_a_paineis_e_abas_independentes',async()=>{
    await selectValue('pdf-fit','width');await expect(fitReady('width'),true);await expect(widthFits,true);
    const before=await run(dims);
    await click('pdf-thumbnails');await expect(present('pdf-thumb-panel'),true);await expect(widthFits,true);
    const after=await run(dims);assert.notEqual(after,before);
    await click('pdf-thumb-close');await expect(present('pdf-thumb-panel'),false);await expect(widthFits,true);await expect(dims,before);
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[thumbsFixture]});await openSingle();await expect(fitReady('page'),true);
    await expect("document.querySelector('[data-testid=pdf-fit]').value",'page');
    await selectTab('estudo_rotacao.pdf');await expect(fitReady('width'),true);await expect(widthFits,true);
    await selectTab('estudo_miniaturas.pdf');await expect(fitReady('page'),true);
  });
  await check('miniaturas_limitadas_navegacao_e_paineis',async()=>{
    await click('pdf-thumbnails');await expect(present('pdf-thumb-panel'),true);
    await expect("document.querySelectorAll('canvas[data-thumb]').length",20);
    await expect("document.querySelector('canvas[data-thumb=\"1\"]').dataset.ready",'true');
    await expect("document.querySelector('[data-testid=pdf-thumb-1]').getAttribute('aria-current')",'page');
    await click('pdf-thumb-next');await expect("document.querySelector('[data-testid=pdf-thumb-range]').textContent",'21–40 / 45');
    await click('pdf-thumb-25');await expect(paperExpr+"?.dataset.renderPage",'25');
    await expect("document.querySelector('[data-testid=pdf-thumb-25]').getAttribute('aria-current')",'page');
    await click('pdf-thumb-next');await expect("document.querySelectorAll('canvas[data-thumb]').length",5);
    await click('pdf-thumb-45');await expect(paperExpr+"?.dataset.renderPage",'45');
    await expect("document.querySelector('canvas[data-thumb=\"45\"]').dataset.ready",'true');
    await click('pdf-rotate-right');await angle(90);await expect("document.querySelector('canvas[data-thumb=\"45\"]').dataset.ready",'true');
    await expect("(()=>{const c=document.querySelector('canvas[data-thumb=\"45\"]');return c.width>c.height;})()",true);
    await key('F7');await expect(present('pdf-thumb-panel'),false);await key('F7');await expect(present('pdf-thumb-panel'),true);
    await key('F8');await expect(present('upper-bars'),false);await click('pdf-thumb-close');await expect(present('pdf-thumb-panel'),false);
    await click('pdf-thumbnails');await expect(present('pdf-thumb-panel'),true);await key('F8');
    await click('pdf-toc');await expect(present('pdf-thumb-panel'),false);await expect(present('pdf-outline'),true);
    await click('pdf-toc');await expect(present('pdf-outline'),false);
    assert.deepEqual(fs.readFileSync(thumbsFixture),thumbsOriginal);
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await expect("document.querySelectorAll('.tab-pair').length",0);
  });
  const setPage=async n=>{await run("(()=>{const e=document.querySelector('[data-testid=pdf-page]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,"+JSON.stringify(String(n))+");e.dispatchEvent(new Event('input',{bubbles:true}));})()");await run("document.querySelector('[data-testid=pdf-page]').form.requestSubmit()");};
  const activePage=async n=>{await expect("document.querySelector('[data-testid=pdf-page]')?.value",String(n));await expect("("+paperExpr+"?.dataset.renderPage==='"+n+"'&&"+paperExpr+"?.dataset.ready==='true')",true);};
  const surfaceReady=n=>"document.querySelector('.pdf-paper[data-page=\""+n+"\"]')?.dataset.ready==='true'";
  await check('rolagem_continua_virtual_navegacao_e_limite',async()=>{
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[thumbsFixture]});await openSingle();await activePage(1);
    await selectValue('pdf-layout','continuous');await expect(present('pdf-continuous'),true);await expect(surfaceReady(1),true);await expect(surfaceReady(2),true);
    await expect("document.querySelectorAll('.pdf-continuous canvas').length<=8",true);
    await run("(()=>{const v=document.querySelector('[data-testid=pdf-scroll]'),r=document.querySelector('[data-virtual-page=\"2\"]');v.scrollTop=r.offsetTop+20;})()");
    await activePage(2);
    await setPage(25);await activePage(25);await expect("document.querySelectorAll('.pdf-continuous canvas').length<=8",true);
    await click('pdf-next');await activePage(26);await click('pdf-prev');await activePage(25);
    await setPage(45);await activePage(45);await expect("document.querySelector('[data-testid=pdf-next]').disabled",true);
    await setPage(1);await activePage(1);
    await selectValue('pdf-fit','page');await expect(fitReady('page'),true);
    await click('pdf-rotate-right');await angle(90);await expect(pageFits,true);
    await click('pdf-rotate-reset');await angle(0);
    await click('pdf-actual-size');await expect(fitReady('manual'),true);
    assert.deepEqual(fs.readFileSync(thumbsFixture),thumbsOriginal);
  });
  await check('duas_paginas_consecutivas_ultima_impar_e_abas',async()=>{
    await selectValue('pdf-layout','spread');await expect(present('pdf-spread'),true);await expect(surfaceReady(1),true);await expect(surfaceReady(2),true);
    await expect("document.querySelectorAll('.pdf-spread canvas').length",2);
    await selectValue('pdf-fit','page');await expect(fitReady('page'),true);
    await expect("(()=>{const a=document.querySelector('.pdf-paper[data-page=\"1\"]').getBoundingClientRect(),b=document.querySelector('.pdf-paper[data-page=\"2\"]').getBoundingClientRect(),v=document.querySelector('.pdf-scroll').getBoundingClientRect();return a.right<=b.left&&a.left>=v.left&&b.right<=v.right;})()",true);
    await click('pdf-next');await activePage(3);await expect(surfaceReady(4),true);
    await click('pdf-prev');await activePage(1);await expect(surfaceReady(2),true);
    await setPage(45);await activePage(45);await expect("document.querySelectorAll('.pdf-spread canvas').length",1);await expect("document.querySelector('[data-testid=pdf-next]').disabled",true);
    await setPage(2);await activePage(2);await expect(surfaceReady(1),true);
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[scanFixture]});await click('quick-open');await activePage(1);await expect("document.querySelector('[data-testid=pdf-layout]').value",'continuous');
    await selectTab('estudo_miniaturas.pdf');await expect("document.querySelector('[data-testid=pdf-layout]').value",'spread');await activePage(2);
    await expect(surfaceReady(1),true);await key('F7');await key('F8');await expect(present('pdf-layout'),true);await key('F8');await key('F7');
  });
  await check('marcacoes_em_ambas_paginas_sem_trocar_ancora',async()=>{
    await selectValue('pdf-fit','page');await expect(surfaceReady(1),true);await expect(surfaceReady(2),true);
    const choose=n=>"(()=>{const e=Array.from(document.querySelector('.pdf-paper[data-page=\""+n+"\"] .textLayer').querySelectorAll('span')).find(s=>s.textContent.trim().length>5);const r=document.createRange();r.selectNodeContents(e);getSelection().removeAllRanges();getSelection().addRange(r);return getSelection().toString();})()";
    assert.match(await run(choose(2)),/Pagina 2/);
    await click('study-highlight');await expect("document.querySelector('[data-testid=study-toggle]').textContent",'Marcações (1)');
    await expect("!!document.querySelector('.pdf-paper[data-page=\"2\"] [data-type=highlight]')",true);
    await expect("!!document.querySelector('.pdf-paper[data-page=\"1\"] [data-type=highlight]')",false);
    await click('study-select');await expect(surfaceReady(1),true);await expect(surfaceReady(2),true);
    assert.match(await run(choose(1)),/Pagina 1/);await click('study-underline');await expect("document.querySelector('[data-testid=study-toggle]').textContent",'Marcações (2)');
    await expect("!!document.querySelector('.pdf-paper[data-page=\"1\"] [data-type=underline]')",true);
    await click('study-arrow');await run("(()=>{const e=document.querySelector('.pdf-paper[data-page=\"2\"] .study-draw-surface'),r=e.getBoundingClientRect();for(const [type,x,y] of [['pointerdown',.2,.4],['pointermove',.4,.5],['pointerup',.6,.6]])e.dispatchEvent(new PointerEvent(type,{bubbles:true,button:0,pointerId:1,clientX:r.left+x*r.width,clientY:r.top+y*r.height}));})()");
    await expect("document.querySelector('[data-testid=study-toggle]').textContent",'Marcações (3)');
    await expect("!!document.querySelector('.pdf-paper[data-page=\"2\"] [data-type=arrow]')",true);
    await click('study-note');await run("(()=>{const e=document.querySelector('.pdf-paper[data-page=\"1\"] .study-draw-surface'),r=e.getBoundingClientRect();e.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,pointerId:1,clientX:r.left+.5*r.width,clientY:r.top+.5*r.height}));})()");
    await expect(present('study-note-editor'),true);
    await run("(()=>{const t=document.querySelector('[data-testid=study-note-text]');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(t,'Nota na primeira página');t.dispatchEvent(new Event('input',{bubbles:true}));})()");
    await click('study-note-save');await expect("document.querySelector('[data-testid=study-toggle]').textContent",'Marcações (4)');
    await expect("!!document.querySelector('.pdf-paper[data-page=\"1\"] [data-type=note]')",true);
    await click('study-select');await selectValue('pdf-layout','continuous');await activePage(1);await expect("!!document.querySelector('.pdf-paper[data-page=\"1\"] [data-type=note]')",true);
    await setPage(25);await activePage(25);assert.match(await run(choose(25)),/Pagina 25/);await click('study-highlight');await expect("document.querySelector('[data-testid=study-toggle]').textContent",'Marcações (5)');
    await click('study-select');await expect("!!document.querySelector('.pdf-paper[data-page=\"25\"] [data-type=highlight]')",true);
    await click('export-marks');await expect(present('notebook'),true);
    await expect("Array.from(document.querySelectorAll('[data-testid=notebook-row]')).some(e=>e.textContent.includes('Página 2 · estudo_miniaturas.pdf')&&!e.querySelector('[data-testid=notebook-go]').disabled)",true);
    await run("Array.from(document.querySelectorAll('[data-testid=notebook-row]')).find(e=>e.textContent.includes('Página 2 · estudo_miniaturas.pdf')&&!e.querySelector('[data-testid=notebook-go]').disabled).querySelector('[data-testid=notebook-go]').click()");
    await expect(present('notebook'),false);await activePage(2);await expect("!!document.querySelector('.pdf-paper[data-page=\"2\"] [data-type=arrow]')",true);
    await setPage(1);await activePage(1);await expect("!!document.querySelector('.pdf-paper[data-page=\"1\"] [data-type=underline]')",true);
    await selectValue('pdf-layout','single');await activePage(1);await expect("!!document.querySelector('.pdf-paper[data-page=\"1\"] [data-type=underline]')",true);
    await click('pdf-next');await activePage(2);await expect("!!document.querySelector('.pdf-paper[data-page=\"2\"] [data-type=highlight]')",true);
    assert.deepEqual(fs.readFileSync(thumbsFixture),thumbsOriginal);
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await expect("document.querySelectorAll('.tab-pair').length",0);
  });
  const searchFixture=join(__dirname,'../../resources/fixtures/estudo_busca.pdf');
  const searchOriginal=fs.readFileSync(searchFixture);
  const setSearch=async(q)=>run("(()=>{const e=document.querySelector('[data-testid=search-query]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,"+JSON.stringify(q)+");e.dispatchEvent(new Event('input',{bubbles:true}));})()");
  const searchCount=async count=>{await click('search-submit');await expect("document.querySelector('[data-testid=search-status]')?.textContent.startsWith('"+count+" ocorrência(s)')",true);};
  await check('busca_avancada_filtros_e_contagem',async()=>{
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[searchFixture]});await openSingle();await activePage(1);
    if(!await run(present('search-panel')))await click('quick-search');await expect(present('search-panel'),true);
    await setSearch('ação');await searchCount(5);
    await click('search-case');await click('search-whole');await searchCount(2);
    await click('search-case');await click('search-accents');await setSearch('acao');await searchCount(5);
    await click('search-whole');await searchCount(7);
    await click('search-accents');await setSearch('a.b');await searchCount(1);
    await setSearch('inexistente-exemplo');await searchCount(0);
    await expect(present('search-hit-0'),false);
  });
  await check('busca_destaque_exato_rotacao_e_modos',async()=>{
    await setSearch('termo comum');await searchCount(2);
    await click('search-hit-0');await activePage(1);
    await expect("document.querySelectorAll('.pdf-paper[data-page=\"1\"] .pdf-search-marker.active').length>=2",true);
    await expect("document.querySelector('[data-testid=search-position]').textContent",'1 / 2');
    await click('pdf-rotate-right');await angle(90);
    await expect("document.querySelectorAll('.pdf-paper[data-page=\"1\"] .pdf-search-marker.active').length>=2",true);
    await click('pdf-rotate-reset');await angle(0);
    await selectValue('pdf-layout','spread');await expect(surfaceReady(2),true);
    await expect("!!document.querySelector('.pdf-paper[data-page=\"2\"] .pdf-search-marker')",true);
    await click('search-next');await activePage(2);
    await expect("!!document.querySelector('.pdf-paper[data-page=\"2\"] .pdf-search-marker.active')",true);
    await expect("document.querySelector('[data-testid=search-position]').textContent",'2 / 2');
    await selectValue('pdf-layout','continuous');await activePage(2);
    await click('search-prev');await activePage(1);
    await expect("!!document.querySelector('.pdf-paper[data-page=\"1\"] .pdf-search-marker.active')",true);
    await click('quick-search');await expect(present('search-panel'),false);
    await expect("document.querySelectorAll('.pdf-search-marker').length",0);
    assert.deepEqual(fs.readFileSync(searchFixture),searchOriginal);
  });
  await check('busca_avancada_navega_entre_documentos_e_limpa_escopo',async()=>{
    await selectValue('pdf-layout','single');await activePage(1);
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[fixtureA,fixtureB]});await openSingle();
    await expect("document.querySelectorAll('.tab-pair').length",3);await click('quick-search');await expect(present('search-panel'),true);
    await setSearch('termo comum');await searchCount(4);
    await click('search-hit-0');await expect("document.querySelector('.tab-pair.active .tab').textContent",'estudo_busca.pdf');
    await click('search-next');await activePage(2);
    await click('search-next');await expect("document.querySelector('.tab-pair.active .tab').textContent",'estudo_A.pdf');await activePage(2);
    await click('search-next');await expect("document.querySelector('.tab-pair.active .tab').textContent",'estudo_B.pdf');await activePage(1);
    await expect("document.querySelector('[data-testid=search-position]').textContent",'4 / 4');
    await expect("document.querySelector('[data-testid=search-next]').disabled",true);
    await click('search-prev');await expect("document.querySelector('.tab-pair.active .tab').textContent",'estudo_A.pdf');
    await selectValue('search-scope','current');await searchCount(1);
    await expect(present('search-hit-1'),false);
    await selectTab('estudo_B.pdf');await expect("document.querySelectorAll('.pdf-search-marker').length",0);
    await click('quick-search');await expect(present('search-panel'),false);
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await expect("document.querySelectorAll('.tab-pair').length",0);
    assert.deepEqual([fixtureA,fixtureB].map(p=>fs.readFileSync(p).toString('base64')),hashes);
  });
  await check('mr033_escape_fecha_busca_sem_alterar_marcacoes_e_pagina',async()=>{
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[searchFixture]});await openSingle();await activePage(1);
    await setPage(2);await activePage(2);
    await click('study-highlight');await expect("document.querySelector('[data-testid=study-highlight]').getAttribute('aria-pressed')",'true');
    const count=await run("document.querySelector('[data-testid=study-toggle]').textContent");
    await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'f',ctrlKey:true,bubbles:true,cancelable:true}))");
    await expect(present('search-panel'),true);await expect("document.activeElement.dataset.testid",'search-query');
    await setSearch('ação');await searchCount(5);
    await expect("!!document.querySelector('.pdf-search-marker')",true);
    await run("document.querySelector('[data-testid=search-query]').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))");
    await expect(present('search-panel'),false);await expect("document.querySelectorAll('.pdf-search-marker').length",0);await activePage(2);
    await expect("document.activeElement.dataset.testid",'pdf-scroll');
    await expect("document.querySelector('[data-testid=study-highlight]').getAttribute('aria-pressed')",'true');
    await expect("document.querySelector('[data-testid=study-toggle]').textContent",count);
    await key('Escape',true);await expect("document.querySelector('[data-testid=study-highlight]').getAttribute('aria-pressed')",'true');
    await key('Escape');await expect("document.querySelector('[data-testid=study-select]').getAttribute('aria-pressed')",'true');
    assert.deepEqual(fs.readFileSync(searchFixture),searchOriginal);
  });
  await check('mr033_escape_prioridade_menu_e_barras_recolhidas',async()=>{
    await click('quick-search');await expect(present('search-panel'),true);
    await run("document.querySelector('.tab-pair .tab').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}))");
    await expect(present('context-menu'),true);await key('Escape');await expect(present('context-menu'),false);await expect(present('search-panel'),true);
    await run("document.querySelector('[data-testid=pdf-scroll]').focus()");
    await key('F7');await key('F8');await expect(present('upper-bars'),false);await expect(present('space-panel'),false);
    await key('Escape');await expect(present('search-panel'),false);await expect("document.activeElement.dataset.testid",'pdf-scroll');await activePage(2);
    await key('F8');await key('F7');await expect(present('upper-bars'),true);await expect(present('space-panel'),true);
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await expect("document.querySelectorAll('.tab-pair').length",0);
  });
  const printBlockedFixture=join(__dirname,'../../resources/fixtures/estudo_impressao_bloqueada.pdf');
  const printBlockedOriginal=fs.readFileSync(printBlockedFixture);
  const printShortcut=async()=>run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'p',ctrlKey:true,bubbles:true,cancelable:true}))");
  const setRange=async value=>run("(()=>{const e=document.querySelector('[data-testid=print-range]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,"+JSON.stringify(value)+");e.dispatchEvent(new Event('input',{bubbles:true}));})()");
  const printReady=async()=>{await expect(present('print-preview'),true);await expect("document.querySelector('[data-testid=print-submit]').disabled",false);};
  await check('impressao_dialogo_previa_intervalos_e_cancelamento',async()=>{
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[searchFixture]});await openSingle();await activePage(1);
    await setPage(2);await activePage(2);await printShortcut();await expect(present('print-dialog'),true);await printReady();
    await expect("document.querySelector('[data-testid=print-count]').textContent",'Página 1 de 2 · PDF 1');
    await click('print-preview-next');await expect("document.querySelector('[data-testid=print-count]').textContent",'Página 2 de 2 · PDF 2');
    await click('print-current');await expect("document.querySelector('[data-testid=print-count]').textContent",'Página 1 de 1 · PDF 2');await printReady();
    await click('print-custom');await setRange('1-3');await expect(present('print-range-error'),true);await expect("document.querySelector('[data-testid=print-submit]').disabled",true);
    await setRange('2, 1-2');await expect("document.querySelector('[data-testid=print-count]').textContent",'Página 1 de 2 · PDF 1');await printReady();
    await selectValue('print-paper','Letter');await selectValue('print-orientation','landscape');await printReady();
    await key('Escape');await expect(present('print-dialog'),false);await activePage(2);assert.equal(printEvidence,null);
    await key('F7');await key('F8');await expect(present('upper-bars'),false);await click('quick-print');await printReady();
    await click('print-cancel');await expect(present('print-dialog'),false);await key('F8');await key('F7');
  });
  await check('impressao_prova_pdf_dois_lotes_e_orientacao',async()=>{
    await click('quick-print');await printReady();await selectValue('print-orientation','landscape');await selectValue('print-paper','Letter');await printReady();await click('print-submit');
    await expect(present('print-dialog'),false);assert.ok(printEvidence);
    const {pdf,job}=printEvidence;assert.equal(job.pages.length,2);assert.equal(job.paper,'Letter');assert.equal(job.orientation,'landscape');assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
    const raw=pdf.toString('latin1');assert.match(raw,/\/Count\s+2\b/);assert.match(raw,/\/MediaBox\s*\[0 0 792 612\]/);
    await printShortcut();await printReady();await click('print-current');await printReady();await click('print-submit');await expect(present('print-dialog'),false);
    assert.equal(printEvidence.job.pages.length,1);assert.match(printEvidence.pdf.toString('latin1'),/\/Count\s+1\b/);
    const box=/\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]/.exec(printEvidence.pdf.toString('latin1'));assert.ok(box&&Math.abs(Number(box[1])-595)<3&&Math.abs(Number(box[2])-842)<3,box?.[0]);
    assert.deepEqual(fs.readFileSync(searchFixture),searchOriginal);await activePage(2);
  });
  await check('impressao_marcacoes_opcionais_e_pdf_bloqueado',async()=>{
    await setPage(1);await activePage(1);
    await run("(()=>{const e=Array.from(document.querySelector('[data-testid=pdf-text]').querySelectorAll('span')).find(s=>s.textContent.includes('Ação'));const r=document.createRange();r.selectNodeContents(e);getSelection().removeAllRanges();getSelection().addRange(r);})()");
    await click('study-highlight');await expect("document.querySelector('[data-testid=study-toggle]').textContent",'Marcações (1)');await click('study-select');
    await printShortcut();await printReady();await click('print-current');await printReady();await click('print-submit');await expect(present('print-dialog'),false);
    const original=Buffer.from(printEvidence.job.pages[0]);
    await printShortcut();await printReady();await click('print-current');await printReady();await click('print-marks');await printReady();
    await click('print-submit');await expect(present('print-dialog'),false);
    assert.notDeepEqual(printEvidence.job.pages[0],original);assert.deepEqual(fs.readFileSync(searchFixture),searchOriginal);
    await expect("document.querySelector('[data-testid=study-toggle]').textContent",'Marcações (1)');
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[printBlockedFixture]});await openSingle();await expect("document.querySelector('.tab-pair.active .tab')?.textContent",'estudo_impressao_bloqueada.pdf');await activePage(1);await click('quick-print');await expect(present('print-blocked'),true);await expect("document.querySelector('[data-testid=print-submit]').disabled",true);
    await click('print-cancel');await expect(present('print-dialog'),false);assert.deepEqual(fs.readFileSync(printBlockedFixture),printBlockedOriginal);
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await expect("document.querySelectorAll('.tab-pair').length",0);
    assert.equal((await run("marcialReader.printPdf('invalid',{paper:'A4',orientation:'portrait',pages:[]})")).ok,false);
  });
  const freeTextItem="document.querySelector('.study-item[data-study-type=freetext]')";
  const freeTextOverlay="document.querySelector('.study-freetext [data-type=freetext]')";
  const inputStudy=(id,value)=>run("(()=>{const t=document.querySelector('[data-testid="+id+"]');const proto=t.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(t,"+JSON.stringify(value)+");t.dispatchEvent(new Event('input',{bubbles:true}));})()");
  await check('mr035_texto_livre_criacao_edicao_zoom_rotacao_e_persistencia',async()=>{
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[searchFixture]});await openSingle();await expect("document.querySelector('.tab-pair.active .tab')?.textContent",'estudo_busca.pdf');await activePage(1);
    await setPage(2);await activePage(2);await click('study-freetext');await selectValue('study-color','red');await selectValue('study-text-size','24');
    await run("(()=>{const e=document.querySelector('[data-testid=study-draw-surface]'),r=e.getBoundingClientRect();e.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,pointerId:3,clientX:r.left+.2*r.width,clientY:r.top+.4*r.height}));})()");
    await expect(present('study-note-editor'),true);await inputStudy('study-note-text','Ação de revisão\nSegunda linha');await click('study-note-save');
    await expect("document.querySelector('[data-testid=study-toggle]').textContent",'Marcações (2)');
    await expect(freeTextOverlay+".querySelector('text').textContent",'Ação de revisãoSegunda linha');
    await expect(freeTextOverlay+".dataset.color",'red');await expect(freeTextOverlay+".querySelector('text').getAttribute('font-size')",'24');
    await key('Escape');await expect("document.querySelector('[data-testid=study-select]').getAttribute('aria-pressed')",'true');
    await click('pdf-zoom-in');await expect(freeTextOverlay+"!==null",true);await click('pdf-rotate-right');await angle(90);await expect(freeTextOverlay+"!==null",true);await click('pdf-rotate-reset');await angle(0);
    await run(freeTextItem+".querySelector('[data-testid=study-edit]').click()");await expect(present('study-edit-text'),true);
    await inputStudy('study-edit-text','Correção de ação\nSegunda linha');await inputStudy('study-edit-note','Nota associada');await inputStudy('study-edit-tag','Texto livre');await selectValue('study-edit-color','blue');await selectValue('study-edit-size','18');await click('study-edit-save');
    await expect(freeTextOverlay+".querySelector('text').textContent",'Correção de açãoSegunda linha');await expect(freeTextOverlay+".dataset.color",'blue');await expect(freeTextOverlay+".querySelector('text').getAttribute('font-size')",'18');
    await run("document.querySelector('.close-tab').click()");await expect("document.querySelectorAll('.tab-pair').length",0);await openSingle();await activePage(1);
    await expect("document.querySelector('[data-testid=study-toggle]').textContent",'Marcações (2)');await setPage(2);await activePage(2);await expect(freeTextOverlay+".querySelector('text').textContent",'Correção de açãoSegunda linha');
  });
  await check('mr035_texto_livre_caderno_e_copia_pdf_nativa',async()=>{
    await click('export-marks');await expect(present('notebook'),true);await selectValue('notebook-type','freetext');await inputStudy('notebook-query','correcao de acao');await expect("document.querySelectorAll('[data-testid=notebook-row]').length",1);
    await expect("document.querySelector('[data-testid=notebook-row]').textContent.includes('Nota associada')",true);await click('notebook-go');await expect(present('notebook'),false);await activePage(2);
    const output=join(tempProfile,'texto_livre_copia.pdf');dialog.showSaveDialog=async()=>({canceled:false,filePath:output});await click('save-pdf-copy');
    await expect("document.querySelector('.open-notice')?.textContent.includes('Cópia PDF anotada salva')",true);
    const bytes=fs.readFileSync(output);assert.deepEqual(bytes.subarray(0,searchOriginal.length),searchOriginal);assert.match(bytes.toString('latin1'),/\/Subtype\s*\/FreeText/);assert.deepEqual(fs.readFileSync(searchFixture),searchOriginal);
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[output]});await openSingle();await expect("document.querySelector('.tab-pair.active .tab')?.textContent",'texto_livre_copia.pdf');await activePage(1);await setPage(2);await activePage(2);await expect("document.querySelector('[data-testid=study-toggle]').textContent",'Marcações (0)');
    await run("document.querySelector('.tab-pair.active .close-tab').click()");await expect("document.querySelector('.tab-pair.active .tab')?.textContent",'estudo_busca.pdf');await activePage(2);
  });
  await check('mr035_texto_livre_impressao_opcional_e_exclusao',async()=>{
    await printShortcut();await printReady();await click('print-current');await printReady();await click('print-submit');await expect(present('print-dialog'),false);
    const original=Buffer.from(printEvidence.job.pages[0]);
    await printShortcut();await printReady();await click('print-current');await printReady();await click('print-marks');await printReady();await click('print-submit');await expect(present('print-dialog'),false);
    assert.notDeepEqual(printEvidence.job.pages[0],original);assert.deepEqual(fs.readFileSync(searchFixture),searchOriginal);
    if(!await run(present('study-list')))await click('study-toggle');
    await run(freeTextItem+".querySelector('[data-testid=study-remove]').click()");await expect("document.querySelector('[data-testid=study-toggle]').textContent",'Marcações (1)');await expect(freeTextOverlay+"===null",true);
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await expect("document.querySelectorAll('.tab-pair').length",0);
  });
  const a11yKey=(k,options={})=>run("(()=>{const e=new KeyboardEvent('keydown',"+JSON.stringify({key:k,bubbles:true,cancelable:true,...options})+");(document.activeElement||window).dispatchEvent(e);return e.defaultPrevented;})()");
  const focused="document.activeElement?.dataset.testid";
  const focusTest=id=>run("document.querySelector('[data-testid="+id+"]')?.focus()");
  const zone="document.activeElement?.closest('[data-focus-zone]')?.dataset.focusZone";
  await check('f205b_ajuda_teclado_modal_e_retorno_foco',async()=>{
    await focusTest('quick-help');assert.equal(await a11yKey('F1'),true);
    await expect(present('keyboard-help'),true);await expect(focused,'help-close');
    await expect("document.querySelector('[data-testid=keyboard-help]').open",true);
    await a11yKey('F8');await expect(present('upper-bars'),true);
    await a11yKey('F6');await expect(focused,'help-close');
    await a11yKey('Tab',{ctrlKey:true});await expect(focused,'help-close');
    await run("document.querySelector('[data-testid=home-tab]').focus()");await expect(focused,'help-close');
    await a11yKey('Escape');await expect(present('keyboard-help'),false);await expect(focused,'quick-help');
  });
  await check('f205b_regioes_f6_foco_visivel_e_paineis',async()=>{
    await focusTest('home-tab');await expect(zone,'abas');await a11yKey('F6');await expect(zone,'controles rápidos');
    await a11yKey('F6');await expect(zone,'meu espaço');await a11yKey('F6',{shiftKey:true});await expect(zone,'controles rápidos');
    await a11yKey('F6',{shiftKey:true});await expect(zone,'abas');await a11yKey('F6',{shiftKey:true});await expect(zone,'ferramentas');
    await a11yKey('F8');await expect(present('upper-bars'),false);await expect(focused,'toggle-toolbar');
    await a11yKey('F6');await expect(zone,'meu espaço');await a11yKey('F7');await expect(present('space-panel'),false);await expect(focused,'toggle-panel');
    await a11yKey('F7');await a11yKey('F8');await expect(present('upper-bars'),true);await expect(present('space-panel'),true);
    // Headless smoke hides the native window. Emulate document focus only inside this test.
    const dbg=win.webContents.debugger;dbg.attach('1.3');
    try{
      await dbg.sendCommand('Emulation.setFocusEmulationEnabled',{enabled:true});
      await focusTest('quick-help');await expect(focused,'quick-help');
      assert.ok(await run("(()=>{const e=document.activeElement,s=getComputedStyle(e);return document.hasFocus()&&e.matches(':focus')&&parseFloat(s.outlineWidth)>=3&&s.outlineStyle==='solid';})()"));
      await dbg.sendCommand('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9,nativeVirtualKeyCode:9});
      await dbg.sendCommand('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9,nativeVirtualKeyCode:9});
      await expect(focused,'toggle-panel');
      await dbg.sendCommand('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',modifiers:8,windowsVirtualKeyCode:9,nativeVirtualKeyCode:9});
      await dbg.sendCommand('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',modifiers:8,windowsVirtualKeyCode:9,nativeVirtualKeyCode:9});
      await expect(focused,'quick-help');
    }finally{await dbg.sendCommand('Emulation.setFocusEmulationEnabled',{enabled:false});dbg.detach();}
  });
  await check('f205b_abas_ctrl_tab_menu_contextual_e_pagina_pdf',async()=>{
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[searchFixture,fixtureA]});await openSingle();await expect("document.querySelectorAll('.tab-pair').length",2);await expect("document.querySelector('.tab-pair.active .tab')?.textContent",'estudo_A.pdf');await activePage(1);
    await a11yKey('Tab',{ctrlKey:true});await expect("document.querySelector('[data-testid=home-tab]').getAttribute('aria-pressed')",'true');await expect(focused,'home-tab');
    await a11yKey('Tab',{ctrlKey:true});await expect("document.querySelector('.tab-pair.active .tab')?.textContent",'estudo_busca.pdf');await activePage(1);
    await a11yKey('Tab',{ctrlKey:true,shiftKey:true});await expect(focused,'home-tab');
    await a11yKey('Tab',{ctrlKey:true});await activePage(1);await expect("document.activeElement.classList.contains('tab')",true);
    await a11yKey('F10',{shiftKey:true});await expect(present('context-menu'),true);
    await a11yKey('ArrowDown');await expect("document.activeElement.textContent",'Fechar outras abas');
    await a11yKey('Escape');await expect(present('context-menu'),false);await expect("document.activeElement.classList.contains('tab')",true);
    await focusTest('pdf-scroll');await a11yKey('PageDown');await activePage(2);await a11yKey('Home');await activePage(1);await a11yKey('End');await activePage(2);await a11yKey('PageUp');await activePage(1);
    await focusTest('pdf-page');await a11yKey('End');await activePage(1);
    assert.deepEqual(fs.readFileSync(searchFixture),searchOriginal);
  });
  await check('f205b_nomes_acessiveis_e_texto_extraivel_ax',async()=>{
    const dbg=win.webContents.debugger;dbg.attach('1.3');
    try{
      await dbg.sendCommand('Accessibility.enable');const {nodes}=await dbg.sendCommand('Accessibility.getFullAXTree');
      const names=nodes.filter(n=>!n.ignored).map(n=>n.name?.value).filter(Boolean);
      for(const label of ['Próxima página','Reduzir zoom','Aumentar zoom','Inserir texto livre','Ajuda de teclado (F1)','Leitura PDF, página 1 de 2'])assert.ok(names.includes(label),label);
      assert.ok(nodes.some(n=>!n.ignored&&n.role?.value==='StaticText'&&String(n.name?.value).includes('Ação')), 'Texto PDF na árvore de acessibilidade');
    }finally{dbg.detach();}
    await click('quick-notebook');await expect(present('notebook'),true);await expect(focused,'notebook-query');await click('notebook-close');await expect(focused,'quick-notebook');
    await click('quick-print');await expect(present('print-dialog'),true);await a11yKey('F1');await expect(present('keyboard-help'),false);await key('Escape');await expect(present('print-dialog'),false);await expect(focused,'pdf-scroll');
  });
  await check('f205b_epub_teclas_na_leitura_sem_interferir_nos_controles',async()=>{
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[epub3]});await openSingle();await expect(present('epub-reader'),true);
    await click('epub-toc-1');await expect("("+idx+").startsWith('Seção: 1/')",true);await expect("Number(("+idx+").split('/')[1])>1",true);
    await focusTest('epub-viewport');await a11yKey('ArrowDown');await expect("("+idx+").startsWith('Seção: 2/')",true);
    await focusTest('epub-font');assert.equal(await a11yKey('ArrowUp'),false);await expect("("+idx+").startsWith('Seção: 2/')",true);
    await focusTest('quick-help');await a11yKey('F1');await expect(present('keyboard-help'),true);await a11yKey('ArrowUp');await a11yKey('Escape');await expect("("+idx+").startsWith('Seção: 2/')",true);
    await focusTest('epub-viewport');await a11yKey('ArrowUp');await expect("("+idx+").startsWith('Seção: 1/')",true);
  });
  await check('f205b_janela_menor_ampliacao_150_200_e_temas',async()=>{
    const saved=win.getBounds(),factor=win.webContents.getZoomFactor();
    try{
      await selectTab('estudo_busca.pdf');await activePage(1);
      win.setSize(900,600);
      for(const zoom of [1,1.5,2]){
        win.webContents.setZoomFactor(zoom);await new Promise(ok=>setTimeout(ok,200));
        await expect("(()=>{const a=document.querySelector('.app'),b=a.getBoundingClientRect();return b.width<=innerWidth+1&&b.height<=innerHeight+1;})()",true);
        await focusTest('toggle-toolbar');await expect(focused,'toggle-toolbar');
        await a11yKey('F8');await expect(present('upper-bars'),false);await a11yKey('F7');await expect(present('space-panel'),false);
        await expect("document.querySelector('[data-testid=pdf-scroll]').clientHeight>50",true);
        await a11yKey('F1');await expect(present('keyboard-help'),true);await expect("document.querySelector('[data-testid=keyboard-help]').getBoundingClientRect().width<=innerWidth+1",true);await a11yKey('Escape');
        await a11yKey('F7');await a11yKey('F8');await expect(present('upper-bars'),true);
      }
      await click('theme');await expect("document.documentElement.dataset.theme",'dark');await click('theme');await expect("document.documentElement.dataset.theme",'light');
    }finally{win.webContents.setZoomFactor(factor);win.setBounds(saved);}
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await expect("document.querySelectorAll('.tab-pair').length",0);
  });
  await check('f301_biblioteca_PDF_EPUB_cadastro_e_deduplicacao',async()=>{
    await click('quick-library');await expect(present('library-dialog'),true);await expect(present('library-empty'),true);await click('library-close');
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[fixtureA,epub3]});
    await openSingle();await expect("document.querySelectorAll('.tab-pair').length",2);await expect(present('epub-reader'),true);
    await click('quick-library');await expect("document.querySelector('[data-testid=library-add]').disabled",false);await click('library-add');await expect("document.querySelectorAll('[data-testid=library-item]').length",1);await expect("document.querySelector('[data-testid=library-add]').disabled",false);await click('library-add');
    await expect("document.querySelector('[data-testid=library-status]').textContent",'Referência salva na biblioteca.');await expect("document.querySelectorAll('[data-testid=library-item]').length",1);
    await click('library-close');await selectTab('estudo_A.pdf');await activePage(1);
    await click('quick-library');await expect("document.querySelector('[data-testid=library-add]').disabled",false);await click('library-add');await expect("document.querySelectorAll('[data-testid=library-item]').length",2);await expect("document.querySelector('[data-testid=library-close]').disabled",false);await click('library-close');
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await expect("document.querySelectorAll('.tab-pair').length",0);
    assert.equal(store.listLibrary().length,2);
  });
  await check('f301_biblioteca_reabertura_sem_dialogo_e_preservacao',async()=>{
    dialog.showOpenDialog=async()=>{throw Error('Não deve usar o seletor');};
    await click('quick-library');await expect("document.querySelectorAll('[data-testid=library-item]').length",2);
    await run("Array.from(document.querySelectorAll('[data-testid=library-item]')).find(x=>x.textContent.includes('estudo_A.pdf')).querySelector('[data-testid=library-open-item]').click()");
    await expect("document.querySelectorAll('.tab-pair').length",1);await activePage(1);
    await click('quick-library');await expect("document.querySelectorAll('[data-testid=library-item]').length",2);
    await run("Array.from(document.querySelectorAll('[data-testid=library-item]')).find(x=>x.textContent.includes('MarcialReader_teste_epub3.epub')).querySelector('[data-testid=library-open-item]').click()");
    await expect("document.querySelectorAll('.tab-pair').length",2);await expect(present('epub-reader'),true);
    assert.equal(fs.readFileSync(fixtureA).toString('base64'),hashes[0]);
  });
  await check('f301_biblioteca_remocao_e_acesso_com_paineis_recolhidos',async()=>{
    await key('F7');await key('F8');await expect(present('upper-bars'),false);await expect(present('space-panel'),false);
    await click('quick-library');await expect("document.querySelectorAll('[data-testid=library-item]').length",2);await click('library-remove-item');await expect("document.querySelectorAll('[data-testid=library-item]').length",1);await expect("document.querySelector('[data-testid=library-close]').disabled",false);await click('library-close');
    await expect("document.querySelectorAll('.tab-pair').length",2);assert.equal(store.listLibrary().length,1);assert.equal(fs.readFileSync(fixtureA).toString('base64'),hashes[0]);
    await key('F7');await key('F8');await expect(present('upper-bars'),true);await expect(present('space-panel'),true);
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await expect("document.querySelectorAll('.tab-pair').length",0);
  });
  await check('mr036_ajuste_pdf_por_documento_e_reabertura',async()=>{
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[fixtureA,fixtureB]});
    await openSingle();await expect("document.querySelectorAll('.tab-pair').length",2);await activePage(1);
    await selectValue('pdf-fit','page');await expect(fitReady('page'),true);await expect(pageFits,true);
    await selectTab('estudo_A.pdf');await activePage(1);await selectValue('pdf-fit','width');await expect(fitReady('width'),true);await expect(widthFits,true);
    await click('quick-library');await expect("document.querySelector('[data-testid=library-add]').disabled",false);await click('library-add');
    await expect("document.querySelectorAll('[data-testid=library-item]').length",2);await expect("document.querySelector('[data-testid=library-close]').disabled",false);await click('library-close');
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await expect("document.querySelectorAll('.tab-pair').length",0);
    await click('quick-library');await expect("document.querySelectorAll('[data-testid=library-item]').length",2);
    await run("Array.from(document.querySelectorAll('[data-testid=library-item]')).find(x=>x.textContent.includes('estudo_A.pdf')).querySelector('[data-testid=library-open-item]').click()");
    await activePage(1);await chooseLayout('single');await expect(fitReady('width'),true);await expect(widthFits,true);
    await click('pdf-actual-size');await expect(fitReady('manual'),true);await click('pdf-zoom-in');await expect("document.querySelector('[data-testid=pdf-zoom]').textContent",'110%');
    await run("document.querySelector('.close-tab').click()");await expect("document.querySelectorAll('.tab-pair').length",0);
    await openSingle();await expect("document.querySelectorAll('.tab-pair').length",2);await activePage(1);await expect(fitReady('page'),true);await expect(pageFits,true);
    await selectTab('estudo_A.pdf');await activePage(1);await expect(fitReady('manual'),true);await expect("document.querySelector('[data-testid=pdf-zoom]').textContent",'110%');
    assert.equal(fs.readFileSync(fixtureA).toString('base64'),hashes[0]);assert.equal(fs.readFileSync(fixtureB).toString('base64'),hashes[1]);
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await expect("document.querySelectorAll('.tab-pair').length",0);
  });
  await check('f302_metadados_pdf_capa_e_reabertura',async()=>{
    const path=join(__dirname,'../../resources/fixtures/estudo_metadados.pdf'),original=fs.readFileSync(path);
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[path]});await openSingle();await activePage(1);
    await click('quick-library');await expect("document.querySelector('[data-testid=library-add]').disabled",false);await click('library-add');
    const card="Array.from(document.querySelectorAll('[data-testid=library-item]')).find(x=>x.textContent.includes('estudo_metadados.pdf'))";
    await expect("!!("+card+")?.querySelector('[data-testid=library-cover-image]')",true);
    await expect("("+card+").querySelector('[data-testid=library-display-title]').textContent",'Manual de Estudos Marcial');
    await expect("("+card+").querySelector('[data-testid=library-author]').textContent",'Equipe MarcialReader');
    await expect("("+card+").querySelector('[data-testid=library-cover-image]').naturalWidth>0",true);
    await click('library-close');await run("document.querySelector('.close-tab').click()");await expect("document.querySelectorAll('.tab-pair').length",0);
    await click('quick-library');await expect("!!("+card+")?.querySelector('[data-testid=library-cover-image]')",true);
    await run("("+card+").querySelector('[data-testid=library-open-item]').click()");await activePage(1);
    assert.deepEqual(fs.readFileSync(path),original);await run("document.querySelector('.close-tab').click()");await expect("document.querySelectorAll('.tab-pair').length",0);
  });
  await check('f302_epub2_epub3_capas_metadados_e_fallback',async()=>{
    const paths=[2,3].map(v=>join(__dirname,'../../resources/fixtures/estudo_capa_epub'+v+'.epub'));
    const original=paths.map(p=>fs.readFileSync(p));
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:paths});await openSingle();await expect("document.querySelectorAll('.tab-pair').length",2);await expect(present('epub-reader'),true);
    for(const v of [3,2]){
      await selectTab('estudo_capa_epub'+v+'.epub');await expect(present('epub-reader'),true);
      await click('quick-library');await expect("document.querySelector('[data-testid=library-add]').disabled",false);await click('library-add');
      const card="Array.from(document.querySelectorAll('[data-testid=library-item]')).find(x=>x.textContent.includes('estudo_capa_epub"+v+".epub'))";
      await expect("!!("+card+")?.querySelector('[data-testid=library-cover-image]')",true);
      await expect("("+card+").querySelector('[data-testid=library-display-title]').textContent",'Livro de Estudos EPUB '+v);
      await expect("("+card+").querySelector('[data-testid=library-author]').textContent",'Equipe MarcialReader');
      await expect("("+card+").querySelector('[data-testid=library-cover-image]').naturalWidth>0",true);
      assert.ok((await run("("+card+").textContent")).includes('Editora Exemplo'));
      await click('library-close');
    }
    await click('quick-library');await expect("Array.from(document.querySelectorAll('[data-testid=library-item]')).some(x=>x.textContent.includes('MarcialReader_teste_epub3.epub')&&x.querySelector('[data-testid=library-cover-placeholder]'))",true);
    await click('library-close');await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await expect("document.querySelectorAll('.tab-pair').length",0);
    paths.forEach((p,i)=>assert.deepEqual(fs.readFileSync(p),original[i]));
  });
  const orgCard="Array.from(document.querySelectorAll('[data-testid=library-item]')).find(x=>x.textContent.includes('estudo_metadados.pdf'))";
  const orgInput=async(id,value)=>run("(()=>{const e=document.querySelector('[data-testid="+id+"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,"+JSON.stringify(value)+");e.dispatchEvent(new Event('input',{bubbles:true}));})()");
  const orgCount=n=>expect("document.querySelectorAll('[data-testid=library-item]').length",n);
  const orgIdle=()=>expect("document.querySelector('[data-testid=library-close]').disabled",false);
  const chooseCollection=async(name)=>{
    const c=store.libraryOrganization().collections.find(x=>x.name===name);assert.ok(c);await selectValue('library-filter',c.id);return c.id;
  };
  await check('f303_favoritos_filtro_e_persistencia',async()=>{
    await click('quick-library');await orgIdle();
    await run("("+orgCard+").querySelector('[data-testid=library-favorite]').click()");
    await expect("("+orgCard+")?.querySelector('[data-testid=library-favorite]').getAttribute('aria-pressed')",'true');await orgIdle();
    await selectValue('library-filter','favorites');await orgCount(1);await expect("!!("+orgCard+")",true);
    await click('library-close');await click('quick-library');await orgIdle();
    await expect("("+orgCard+")?.querySelector('[data-testid=library-favorite]').getAttribute('aria-pressed')",'true');
    assert.equal(store.libraryOrganization().favorites.length,1);
  });
  await check('f303_cria_colecoes_multiplas_renomeia_e_filtra',async()=>{
    for(const name of ['Estudos de TI','Leituras futuras']){
      await orgInput('library-new-collection',name);await expect("document.querySelector('[data-testid=library-create-collection]').disabled",false);
      await click('library-create-collection');await expect("document.querySelector('[data-testid=library-status]').textContent",'Coleção criada.');await orgIdle();
    }
    assert.equal(store.libraryOrganization().collections.length,2);
    await run("("+orgCard+").querySelector('.library-memberships').open=true");
    for(const c of store.libraryOrganization().collections){
      const check="Array.from(("+orgCard+").querySelectorAll('[data-collection]')).find(e=>e.dataset.collection==="+JSON.stringify(c.id)+")";
      await run(check+".click()");await expect(check+".checked",true);await orgIdle();
    }
    const doc=store.listLibrary().find(x=>x.title==='estudo_metadados.pdf');assert.equal(store.libraryOrganization().memberships[doc.id].length,2);
    await chooseCollection('Estudos de TI');await orgCount(1);await expect("!!("+orgCard+")",true);
    await orgInput('library-rename','Tecnologia');await click('library-rename-submit');await expect("document.querySelector('[data-testid=library-status]').textContent",'Coleção renomeada.');await orgIdle();
    assert.ok(store.libraryOrganization().collections.some(x=>x.name==='Tecnologia'));await orgCount(1);
    await chooseCollection('Leituras futuras');await orgCount(1);await expect("!!("+orgCard+")",true);
  });
  await check('f303_exclusao_colecao_sem_excluir_documento_e_remover_favorito',async()=>{
    const doc=store.listLibrary().find(x=>x.title==='estudo_metadados.pdf'),before=fs.readFileSync(join(__dirname,'../../resources/fixtures/estudo_metadados.pdf'));
    await click('library-delete-collection');await expect(present('library-confirm-delete'),true);await click('library-confirm-delete');
    await expect("document.querySelector('[data-testid=library-status]').textContent",'Coleção excluída. Documentos preservados.');await orgIdle();
    assert.equal(store.libraryOrganization().collections.length,1);assert.equal(store.libraryOrganization().memberships[doc.id].length,1);assert.ok(store.libraryOrganization().favorites.includes(doc.id));
    await chooseCollection('Tecnologia');await orgCount(1);
    await run("("+orgCard+").querySelector('.library-memberships').open=true");
    const c=store.libraryOrganization().collections[0].id;
    await run("Array.from(("+orgCard+").querySelectorAll('[data-collection]')).find(e=>e.dataset.collection==="+JSON.stringify(c)+").click()");await orgCount(0);await orgIdle();
    await selectValue('library-filter','favorites');await orgCount(1);
    await run("("+orgCard+").querySelector('[data-testid=library-favorite]').click()");await orgCount(0);await orgIdle();
    await selectValue('library-filter','all');await expect("!!("+orgCard+")",true);assert.deepEqual(store.libraryOrganization().favorites,[]);assert.deepEqual(store.libraryOrganization().memberships,{});
    assert.deepEqual(fs.readFileSync(join(__dirname,'../../resources/fixtures/estudo_metadados.pdf')),before);
    await click('library-close');
  });
  const markCount=n=>expect("document.querySelector('[data-testid=epub-marks-toggle]')?.textContent",'Marcações ('+n+')');
  const markReady=()=>expect("document.querySelector('[data-testid=epub-mark-highlight]')?.disabled",false);
  const markRange=(name,quote)=>expect("(()=>{let s='';CSS.highlights.get("+JSON.stringify(name)+")?.forEach(r=>s+=r.toString());return s})()",quote);
  const selectMark=async(selector,start,end)=>{
    await run("(()=>{const n=document.querySelector('[data-testid=epub-content] '+ "+JSON.stringify(selector)+").firstChild,r=document.createRange();r.setStart(n,"+start+");r.setEnd(n,"+end+");const s=getSelection();s.removeAllRanges();s.addRange(r)})()");
  };
  await check('f304a_marca_epub_e_localizador_exato',async()=>{
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await expect("document.querySelectorAll('.tab-pair').length",0);
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[epub3,epub2]});await openSingle();await expect("document.querySelectorAll('.tab-pair').length",2);
    await selectTab('MarcialReader_teste_epub3.epub');await expect(present('epub-reader'),true);await markReady();await markCount(0);
    if(!await run(present('epub-toc')))await click('epub-toc-toggle');
    await click('epub-toc-1');await expect("("+bookText+").includes('Capítulo 1')",true);
    await click('epub-mark-highlight');await expect("document.querySelector('[data-testid=epub-mark-status]').textContent.includes('Selecione')",true);
    await selectMark('h1',0,8);await click('epub-mark-highlight');await markCount(1);await markRange('mr-epub-highlight-yellow','Capítulo');
    await markReady();await selectValue('epub-mark-color','green');await selectMark('p',0,11);await click('epub-mark-underline');await markCount(2);await markRange('mr-epub-underline-green','Parágrafo 1');
    await markReady();await selectValue('epub-mark-color','pink');
    await run("(()=>{const root=document.querySelector('[data-testid=epub-content]'),r=document.createRange();r.setStart(root.querySelector('h1').firstChild,8);r.setEnd(root.querySelector('p').firstChild,11);getSelection().removeAllRanges();getSelection().addRange(r)})()");
    await click('epub-mark-strikeout');await markCount(3);await markRange('mr-epub-strikeout-pink',' 1 — NavegaçãoParágrafo 1');
    const fp=require('node:crypto').createHash('sha256').update(fs.readFileSync(epub3)).digest('hex');
    assert.deepEqual(store.listEpubMarks(fp).map(m=>m.quote),['Capítulo',' 1 — NavegaçãoParágrafo 1','Parágrafo 1']);
    assert.equal(await run("document.querySelector('[data-testid=epub-content]').querySelectorAll('mark').length"),0);
  });
  await check('f304a_refluxo_papel_e_alternancia_de_livros',async()=>{
    await selectValue('epub-font',40);await selectValue('epub-family','times');await selectValue('epub-line',2);await selectValue('epub-margin',64);await selectValue('epub-paper-select','dark');
    await markRange('mr-epub-highlight-yellow','Capítulo');await markRange('mr-epub-underline-green','Parágrafo 1');await markRange('mr-epub-strikeout-pink',' 1 — NavegaçãoParágrafo 1');
    await selectTab('MarcialReader_teste_epub2.epub');await markCount(0);
    await expect("CSS.highlights.get('mr-epub-highlight-yellow')===undefined",true);
    await selectTab('MarcialReader_teste_epub3.epub');await markCount(3);await markRange('mr-epub-highlight-yellow','Capítulo');
  });
  await check('f304a_edita_comentario_etiqueta_cor_e_filtra',async()=>{
    await click('epub-marks-toggle');await expect(present('epub-mark-list'),true);
    await expect("document.querySelectorAll('[data-testid=epub-mark-item]').length",3);
    await click('epub-mark-edit');await expect(present('epub-mark-note'),true);
    await run("(()=>{const e=document.querySelector('[data-testid=epub-mark-note]');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(e,'Comentário com acentuação');e.dispatchEvent(new Event('input',{bubbles:true}))})()");
    await orgInput('epub-mark-tag','Estudo');await selectValue('epub-mark-edit-color','blue');await click('epub-mark-save');
    await expect("document.querySelector('[data-testid=epub-mark-saved-note]')?.textContent",'Comentário com acentuação');
    await expect("document.querySelector('[data-testid=epub-mark-saved-tag]')?.textContent",'#Estudo');
    await markRange('mr-epub-highlight-blue','Capítulo');
    await orgInput('epub-mark-filter','estudo');await expect("document.querySelectorAll('[data-testid=epub-mark-item]').length",1);
    await orgInput('epub-mark-filter','');await expect("document.querySelectorAll('[data-testid=epub-mark-item]').length",3);
    await key('F7');await expect(present('epub-mark-list'),false);await click('epub-marks-toggle');await expect(present('epub-mark-list'),true);
    await key('F8');await expect(present('epub-mark-highlight'),false);await expect(present('epub-mark-list'),true);await key('F8');
  });
  await check('f304a_navega_marcas_entre_capitulos_e_reabre',async()=>{
    await click('epub-toc-toggle');await expect(present('epub-toc'),true);await click('epub-toc-2');await expect("("+bookText+").includes('Capítulo 2')",true);await markReady();
    await selectValue('epub-mark-color','purple');await selectMark('p:last-child',0,15);await click('epub-mark-highlight');await markCount(4);await click('epub-marks-toggle');
    await run("Array.from(document.querySelectorAll('[data-testid=epub-mark-go]')).find(e=>e.textContent==='Capítulo').click()");
    await expect("("+bookText+").includes('Capítulo 1')",true);
    await run("Array.from(document.querySelectorAll('[data-testid=epub-mark-go]')).find(e=>e.textContent.includes('Fim da seção')).click()");
    await expect("("+bookText+").includes('Capítulo 2')",true);await markRange('mr-epub-highlight-purple','Fim da seção 3.');
    await expect("(()=>{let r;CSS.highlights.get('mr-epub-highlight-purple')?.forEach(x=>r=x.getBoundingClientRect());const h=document.querySelector('[data-testid=epub-viewport]').getBoundingClientRect();return !!r&&r.left<h.right&&r.right>h.left})()",true);
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await expect("document.querySelectorAll('.tab-pair').length",0);
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[epub3]});await openSingle();await expect(present('epub-reader'),true);await markCount(4);await click('epub-marks-toggle');await expect(present('epub-mark-list'),true);
    await expect("document.querySelector('[data-testid=epub-mark-saved-note]')?.textContent",'Comentário com acentuação');
    await click('epub-mark-remove');await expect(present('epub-mark-confirm'),true);await click('epub-mark-confirm');await markCount(3);
    assert.deepEqual(fs.readFileSync(epub3).toString('base64'),bookHashes[1]);assert.deepEqual(fs.readFileSync(epub2).toString('base64'),bookHashes[0]);
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");
  });
  await check('f305_pesquisa_biblioteca_com_metadados',async()=>{
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await expect("document.querySelectorAll('.tab-pair').length",0);
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[join(__dirname,'../../resources/fixtures/estudo_metadados.pdf')]});
    await openSingle();await expect(present('pdf-paper'),true);
    await click('quick-library');await expect("document.querySelector('[data-testid=library-add]').disabled",false);await click('library-add');
    await expect("document.querySelector('[data-testid=library-status]').textContent",'Referência salva na biblioteca.');
    await orgInput('library-query','manual de estudos');await expect("Array.from(document.querySelectorAll('[data-testid=library-item]')).some(x=>x.textContent.includes('Manual de Estudos'))",true);
    await orgInput('library-query','__nao_encontrado__');await expect("document.querySelectorAll('[data-testid=library-item]').length",0);
    await click('library-close');await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");
  });
  await check('f305_historico_retomada_pdf_e_limpeza',async()=>{
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[fixtureA]});await openSingle();await expect(present('pdf-paper'),true);
    await click('pdf-next');await expect("document.querySelector('[data-testid=pdf-page]')?.value",'2');
    await expect("window.marcialReader.listHistory().then(r=>r.ok&&r.value.some(x=>x.title==='estudo_A.pdf'&&x.position===2))",true);
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await expect(present('reading-history'),true);
    await run("Array.from(document.querySelectorAll('[data-testid=reading-history] li')).find(x=>x.textContent.includes('estudo_A.pdf')).querySelector('button').click()");
    await expect("document.querySelector('[data-testid=pdf-page]')?.value",'2');await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");
    const count=store.listLibrary().length;await expect("window.marcialReader.clearHistory().then(r=>r.ok)",true);assert.equal(store.listHistory().length,0);assert.equal(store.listLibrary().length,count);
  });
  await check('f304b_caderno_epub_aberto_fechado_e_navegacao',async()=>{
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[epub3]});await openSingle();await expect(present('epub-reader'),true);await markReady();
    if(!await run(present('epub-toc')))await click('epub-toc-toggle');await click('epub-toc-1');await expect("("+bookText+").includes('Capítulo 1')",true);
    await selectMark('h1',0,8);await click('epub-mark-highlight');await expect("document.querySelector('[data-testid=epub-mark-status]').textContent.includes('Marcação salva')",true);
    await click('epub-toc-2');await expect("("+bookText+").includes('Capítulo 2')",true);await click('quick-notebook');await expect(present('notebook'),true);
    const row="Array.from(document.querySelectorAll('[data-testid=notebook-row]')).find(e=>e.textContent.includes('Seção 2')&&e.textContent.includes('Capítulo')&&e.textContent.includes('MarcialReader_teste_epub3.epub'))";
    await expect("!!("+row+")",true);await run("("+row+").querySelector('[data-testid=notebook-go]').click()");await expect(present('notebook'),false);await expect("("+bookText+").includes('Capítulo 1')",true);
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await click('quick-notebook');await expect("!!("+row+")&&("+row+").querySelector('[data-testid=notebook-go]').disabled",true);await click('notebook-close');
    assert.deepEqual(fs.readFileSync(epub3).toString('base64'),bookHashes[1]);
  });
  await check('f306_backup_interface_sqlite_consistente',async()=>{
    const original=dialog.showSaveDialog,output=join(tempProfile,'backup-smoke.sqlite');
    try{
      dialog.showSaveDialog=async()=>({canceled:false,filePath:output});
      await run("Array.from(document.querySelectorAll('.ribbon-tabs button')).find(e=>e.textContent==='Ferramentas').click()");
      await click('backup-data');await expect("document.querySelector('.open-notice')?.textContent.includes('Backup verificado:')",true);
      assert.ok(require('./recovery.cjs').verifyBackup(output)>0);
      const copy=openStore(output);try{assert.equal(copy.listLibrary().length,store.listLibrary().length);assert.equal(copy.integrity(),true);}finally{copy.close();}
    }finally{dialog.showSaveDialog=original;}
  });
  await check('f401_cria_pdf_e_reabre_no_leitor',async()=>{
    const save=dialog.showSaveDialog,open=dialog.showOpenDialog,output=join(tempProfile,'novo-pdf-smoke.pdf');
    try{
      await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");
      await click('home-tab');await click('home-create-pdf');
      await expect("!!document.querySelector('[data-testid=create-pdf-dialog][open]')",true);
      dialog.showSaveDialog=async()=>({canceled:false,filePath:output});
      await run("(()=>{const select=document.querySelector('[data-testid=create-orientation]');select.value='landscape';select.dispatchEvent(new Event('change',{bubbles:true}));})()");
      await click('create-pdf-save');
      await expect("document.querySelector('.open-notice')?.textContent.includes('Novo PDF criado:')",true);
      assert.ok(fs.readFileSync(output).toString('ascii').includes('/MediaBox [0 0 841.89 595.28]'));
      dialog.showOpenDialog=async()=>({canceled:false,filePaths:[output]});
      await click('quick-open');await expect("Array.from(document.querySelectorAll('.tab')).some(e=>e.textContent.includes('novo-pdf-smoke.pdf'))",true);
      await expect("!!document.querySelector('canvas')",true);
      await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await click('home-tab');
    }finally{dialog.showSaveDialog=save;dialog.showOpenDialog=open;}
  });
  await check('f401_cancelamento_e_sobrescrita',async()=>{
    const save=dialog.showSaveDialog,output=join(tempProfile,'novo-pdf-smoke.pdf');
    const before=fs.readFileSync(output);
    try{
      await click('home-create-pdf');await expect("!!document.querySelector('[data-testid=create-pdf-dialog][open]')",true);
      dialog.showSaveDialog=async()=>({canceled:true});
      await click('create-pdf-save');await expect("document.querySelector('[data-testid=create-pdf-message]')?.textContent.includes('cancelado')",true);
      dialog.showSaveDialog=async()=>({canceled:false,filePath:output});
      await click('create-pdf-save');await expect("document.querySelector('[data-testid=create-pdf-message]')?.textContent.includes('sobrescrito')",true);
      assert.deepEqual(fs.readFileSync(output),before);
      await run("document.querySelector('[data-testid=create-pdf-dialog] header button').click()");
      await expect("!document.querySelector('[data-testid=create-pdf-dialog][open]')",true);
    }finally{dialog.showSaveDialog=save;}
  });
  const photoA=join(__dirname,'../../resources/fixtures/imagem_teste_a.jpg'),photoB=join(__dirname,'../../resources/fixtures/imagem_teste_b.png');
  const photosBefore=[fs.readFileSync(photoA),fs.readFileSync(photoB)],imageOutput=join(tempProfile,'imagens-smoke.pdf');
  await check('f402_selecao_miniaturas_e_ordem',async()=>{
    const open=dialog.showOpenDialog;
    try{
      await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await click('home-tab');
      await click('home-create-image-pdf');await expect(present('image-pdf-dialog'),true);
      await expect("document.querySelector('[data-testid=image-pdf-save]').disabled",true);
      dialog.showOpenDialog=async()=>({canceled:false,filePaths:[photoA,photoB]});
      await click('image-pdf-choose');
      await expect("document.querySelectorAll('[data-testid=image-pdf-row]').length",2);
      await expect("Array.from(document.querySelectorAll('[data-testid=image-pdf-row] img')).every(e=>e.complete&&e.naturalWidth>0)",true);
      await click('image-pdf-down');await expect("document.querySelector('[data-testid=image-pdf-row]').textContent.includes('imagem_teste_b.png')",true);
      await click('image-pdf-remove');await expect("document.querySelectorAll('[data-testid=image-pdf-row]').length",1);
      dialog.showOpenDialog=async()=>({canceled:false,filePaths:[photoB]});await click('image-pdf-choose');
      await expect("document.querySelectorAll('[data-testid=image-pdf-row]').length",2);
      await click('image-pdf-down');await expect("document.querySelector('[data-testid=image-pdf-row]').textContent.includes('imagem_teste_b.png')",true);
    }finally{dialog.showOpenDialog=open;}
  });
  await check('f402_cancelamento_invalido_e_sobrescrita',async()=>{
    const save=dialog.showSaveDialog,open=dialog.showOpenDialog,occupied=join(tempProfile,'ocupado-f402.pdf');
    fs.writeFileSync(occupied,'original');
    try{
      dialog.showOpenDialog=async()=>({canceled:true});await click('image-pdf-choose');
      await expect("document.querySelector('[data-testid=image-pdf-message]').textContent.includes('cancelada')",true);
      dialog.showOpenDialog=async()=>({canceled:false,filePaths:[photoA,occupied]});await click('image-pdf-choose');
      await expect("document.querySelector('[data-testid=image-pdf-message]').textContent.includes('rejeitada')",true);
      dialog.showOpenDialog=async()=>({canceled:false,filePaths:Array(201).fill(photoA)});await click('image-pdf-choose');
      await expect("document.querySelector('[data-testid=image-pdf-message]').textContent.includes('1 a 200')",true);
      dialog.showSaveDialog=async()=>({canceled:true});await click('image-pdf-save');
      await expect("document.querySelector('[data-testid=image-pdf-message]').textContent.includes('cancelado')",true);
      dialog.showSaveDialog=async()=>({canceled:false,filePath:occupied});await click('image-pdf-save');
      await expect("document.querySelector('[data-testid=image-pdf-message]').textContent.includes('sobrescrito')",true);
      assert.equal(fs.readFileSync(occupied,'utf8'),'original');
      await expect("document.querySelectorAll('[data-testid=image-pdf-row]').length",2);
    }finally{dialog.showSaveDialog=save;dialog.showOpenDialog=open;}
  });
  await check('f402_cria_pdf_com_imagens_e_reabre',async()=>{
    const save=dialog.showSaveDialog,open=dialog.showOpenDialog;
    try{
      await run("(()=>{const el=document.querySelector('[data-testid=image-pdf-orientation]');el.value='landscape';el.dispatchEvent(new Event('change',{bubbles:true}));})()");
      dialog.showSaveDialog=async()=>({canceled:false,filePath:imageOutput});
      await click('image-pdf-save');await expect("document.querySelector('.open-notice')?.textContent.includes('PDF de imagens criado:')",true);
      assert.equal(await run(present('image-pdf-dialog')),false);
      const content=fs.readFileSync(imageOutput).toString('latin1');
      assert.match(content,/\/Count 2\b/);assert.ok(content.includes('/MediaBox [0 0 841.89 595.28]'));
      assert.ok(content.indexOf('/Width 180 /Height 320')<content.indexOf('/Width 320 /Height 180'));
      assert.deepEqual(fs.readFileSync(photoA),photosBefore[0]);assert.deepEqual(fs.readFileSync(photoB),photosBefore[1]);
      dialog.showOpenDialog=async()=>({canceled:false,filePaths:[imageOutput]});
      await click('quick-open');await expect("Array.from(document.querySelectorAll('.tab')).some(e=>e.textContent.includes('imagens-smoke.pdf'))",true);
      await expect("!!document.querySelector('canvas')",true);
      await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await click('home-tab');
    }finally{dialog.showSaveDialog=save;dialog.showOpenDialog=open;}
  });
  await check('mr038_imagens_grandes_variantes_e_lote_acima_40mib',async()=>{
    const open=dialog.showOpenDialog,save=dialog.showSaveDialog;
    const large=join(tempProfile,'imagem-mais-10mib.jpeg'),output=join(tempProfile,'mr038-lote.pdf');
    const cm=join(__dirname,'../../resources/fixtures/imagem_teste_cmyk.jpg'),mp=join(__dirname,'../../resources/fixtures/imagem_teste_20mp.jpg');
    const original=Buffer.concat([photosBefore[0],Buffer.alloc(11*1048576)]);fs.writeFileSync(large,original);
    try{
      await click('home-create-image-pdf');await expect(present('image-pdf-dialog'),true);
      dialog.showOpenDialog=async()=>({canceled:false,filePaths:[cm,mp,...Array(4).fill(large),...Array(19).fill(photoA)]});
      await click('image-pdf-choose');
      // Large files are decoded sequentially; allow slow Windows hardware time.
      for(let i=0;i<600;i++){if(await run("document.querySelectorAll('[data-testid=image-pdf-row]').length")===25)break;await new Promise(r=>setTimeout(r,100));}
      assert.equal(await run("document.querySelectorAll('[data-testid=image-pdf-row]').length"),25,await run("document.querySelector('[data-testid=image-pdf-message]')?.textContent"));
      await expect("Array.from(document.querySelectorAll('[data-testid=image-pdf-row] img')).every(e=>e.complete&&e.naturalWidth>0)",true);
      await expect("document.querySelector('[data-testid=image-pdf-count]').textContent.includes('25/200')",true);
      dialog.showSaveDialog=async()=>({canceled:false,filePath:output});
      await click('image-pdf-save');await expect("document.querySelector('.open-notice')?.textContent.includes('PDF de imagens criado:')",true);
      assert.match(fs.readFileSync(output).toString('latin1'),/\/Count 25\b/);
      assert.deepEqual(fs.readFileSync(large),original);
      dialog.showOpenDialog=async()=>({canceled:false,filePaths:[output]});
      await click('quick-open');await expect("Array.from(document.querySelectorAll('.tab')).some(e=>e.textContent.includes('mr038-lote.pdf'))",true);
      await expect("!!document.querySelector('canvas')",true);
      await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await click('home-tab');
    }finally{dialog.showOpenDialog=open;dialog.showSaveDialog=save;}
  });
  const organizeSource=join(__dirname,'../../resources/fixtures/estudo_A.pdf'),organizePath=join(tempProfile,'organizado-smoke.pdf');
  const organizeOriginal=fs.readFileSync(organizeSource);
  await check('f403_organizador_miniaturas_ordem_giro_reset',async()=>{
    const open=dialog.showOpenDialog;
    try{
      await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await click('home-tab');
      dialog.showOpenDialog=async()=>({canceled:false,filePaths:[organizeSource]});
      await click('quick-open');await expect("Array.from(document.querySelectorAll('.tab')).some(e=>e.textContent.includes('estudo_A.pdf'))",true);
      await click('quick-organizer');await expect(present('organizer-dialog'),true);
      await expect("Array.from(document.querySelectorAll('.organizer-grid canvas')).length===2&&Array.from(document.querySelectorAll('.organizer-grid canvas')).every(c=>c.dataset.ready==='true')",true);
      await click('organizer-page-2');await click('organizer-prev');await expect("document.querySelector('[data-testid=organizer-page-2]').dataset.position",'1');
      await click('organizer-right');await expect("document.querySelector('[data-testid=organizer-page-2] canvas').dataset.rotation",'90');
      await click('organizer-reset');await expect("document.querySelector('[data-testid=organizer-page-2]').dataset.position",'2');
      await expect("document.querySelector('[data-testid=organizer-page-2] canvas').dataset.rotation",'0');
      await expect("document.querySelector('[data-testid=organizer-save]').disabled",true);
      // Files are reordered internally; the drag never grants OS file paths.
      await run("(()=>{const a=document.querySelector('[data-testid=organizer-page-2]'),b=document.querySelector('[data-testid=organizer-page-1]'),dt=new DataTransfer();a.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));b.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));})()");
      await expect("document.querySelector('[data-testid=organizer-page-2]').dataset.position",'1');
      await click('organizer-right');await expect("document.querySelector('[data-testid=organizer-page-2] canvas').dataset.rotation",'90');
    }finally{dialog.showOpenDialog=open;}
  });
  await check('f403_salvar_cancelar_bloquear_e_preservar',async()=>{
    const save=dialog.showSaveDialog;
    try{
      dialog.showSaveDialog=async()=>({canceled:true});await click('organizer-save');
      await expect("document.querySelector('[data-testid=organizer-message]')?.textContent.includes('Salvamento cancelado')",true);
      await expect("document.querySelector('[data-testid=organizer-page-2]').dataset.position",'1');
      dialog.showSaveDialog=async()=>({canceled:false,filePath:organizeSource});await click('organizer-save');
      await expect("document.querySelector('[data-testid=organizer-message]')?.textContent.includes('sobrescrito')",true);
      assert.deepEqual(fs.readFileSync(organizeSource),organizeOriginal);
      dialog.showSaveDialog=async()=>({canceled:false,filePath:organizePath});await click('organizer-save');
      await expect("document.querySelector('.open-notice')?.textContent.includes('PDF organizado salvo:')",true);
      assert.equal(await run(present('organizer-dialog')),false);
      assert.deepEqual(fs.readFileSync(organizeSource),organizeOriginal);
      assert.ok(fs.readFileSync(organizePath).subarray(0,5).toString()==='%PDF-');
      assert.ok([...requestedAssets].includes('assets/mr-organizer.worker.mjs'));
    }finally{dialog.showSaveDialog=save;}
  });
  await check('f403_reabre_copia_texto_ordem_e_rotacao',async()=>{
    const open=dialog.showOpenDialog;
    try{
      dialog.showOpenDialog=async()=>({canceled:false,filePaths:[organizePath]});
      await click('quick-open');await expect("Array.from(document.querySelectorAll('.tab')).some(e=>e.textContent.includes('organizado-smoke.pdf'))",true);
      await expect("Array.from(document.querySelectorAll('.textLayer')).some(e=>e.textContent.includes('termo comum'))",true);
      // Rotated portrait page is now landscape and retains selectable text.
      await expect("(()=>{const c=document.querySelector('[data-testid=pdf-paper] canvas');return !!c&&c.width>c.height;})()",true);
      await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await click('home-tab');
    }finally{dialog.showOpenDialog=open;}
  });
  await check('f403_bloqueia_protegidos',async()=>{
    const open=dialog.showOpenDialog;
    try{
      dialog.showOpenDialog=async()=>({canceled:false,filePaths:[join(__dirname,'../../resources/fixtures/estudo_impressao_bloqueada.pdf')]});
      await click('quick-open');await expect("Array.from(document.querySelectorAll('.tab')).some(e=>e.textContent.includes('estudo_impressao_bloqueada.pdf'))",true);
      await click('quick-organizer');await expect(present('organizer-blocked'),true);
      await expect("document.querySelector('[data-testid=organizer-save]').disabled",true);
      await click('organizer-close');await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await click('home-tab');
    }finally{dialog.showOpenDialog=open;}
  });
  await check('f403_imagens_rotacao_intrinseca_sumario_e_comentario',async()=>{
    const open=dialog.showOpenDialog,save=dialog.showSaveDialog;
    const input=join(__dirname,'../../resources/fixtures/estudo_organizador.pdf'),output=join(tempProfile,'organizado-completo.pdf'),original=fs.readFileSync(input);
    try{
      dialog.showOpenDialog=async()=>({canceled:false,filePaths:[input]});await click('quick-open');
      await expect("Array.from(document.querySelectorAll('.tab')).some(e=>e.textContent.includes('estudo_organizador.pdf'))",true);
      await click('quick-organizer');await expect("document.querySelectorAll('.organizer-grid canvas').length",3);
      await click('organizer-page-2');await click('organizer-left');await click('organizer-prev');
      await expect("document.querySelector('[data-testid=organizer-page-2]').dataset.position",'1');
      await expect("document.querySelector('[data-testid=organizer-page-2] canvas').dataset.rotation",'270');
      dialog.showSaveDialog=async()=>({canceled:false,filePath:output});await click('organizer-save');
      await expect("document.querySelector('.open-notice')?.textContent.includes('PDF organizado salvo:')&& !document.querySelector('[data-testid=organizer-dialog]')",true);
      assert.deepEqual(fs.readFileSync(input),original);assert.ok(fs.statSync(output).size>1000);
      dialog.showOpenDialog=async()=>({canceled:false,filePaths:[output]});await click('quick-open');await expect("Array.from(document.querySelectorAll('.tab')).some(e=>e.textContent.includes('organizado-completo.pdf'))",true);
      await expect("Array.from(document.querySelectorAll('.textLayer')).some(e=>e.textContent.includes('BRAVO'))",true);
      await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await click('home-tab');
    }finally{dialog.showOpenDialog=open;dialog.showSaveDialog=save;}
  });
  const newDefaultsSource=join(__dirname,'../../resources/fixtures/estudo_organizador.pdf');
  const newDefaultsCopy=join(tempProfile,'orientacao-mr039.pdf');
  await check('mr040_novo_padrao_continuo_ajuste_pagina',async()=>{
    const open=dialog.showOpenDialog;
    try{
      // Fresh fixture has not had a saved fit/zoom in the preceding organizer tests.
      await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await click('home-tab');
      dialog.showOpenDialog=async()=>({canceled:false,filePaths:[newDefaultsSource]});await click('quick-open');await expect(present('pdf-continuous'),true);await activePage(1);
      await expect("document.querySelector('[data-testid=pdf-layout]').value",'continuous');await expect(fitReady('page'),true);await expect(pageFits,true);
      await expect(surfaceReady(2),true);await click('pdf-next');await activePage(2);
      await click('pdf-prev');await activePage(1);
      await selectValue('pdf-fit','width');await expect(fitReady('width'),true);
      await run("document.querySelector('.close-tab').click()");await expect("document.querySelectorAll('.tab-pair').length",0);
      await click('quick-open');await activePage(1);await expect(present('pdf-continuous'),true);await expect(fitReady('width'),true);
    }finally{dialog.showOpenDialog=open;}
  });
  await check('mr039_retrato_paisagem_intrinseca_idempotencia_e_copia',async()=>{
    const open=dialog.showOpenDialog,save=dialog.showSaveDialog,original=fs.readFileSync(newDefaultsSource);
    try{
      await click('quick-organizer');await expect(present('organizer-dialog'),true);
      const orient=async value=>expect("document.querySelector('[data-testid=organizer-orientation]')?.textContent",value);
      const offset=n=>"document.querySelector('[data-testid=organizer-page-"+n+"] canvas')?.dataset.rotation";
      await orient('Retrato');await click('organizer-landscape');await orient('Paisagem');await expect(offset(1),'90');
      await click('organizer-landscape');await expect(offset(1),'90');
      await click('organizer-portrait');await orient('Retrato');await expect(offset(1),'0');
      await click('organizer-page-2');await orient('Retrato');await click('organizer-landscape');await orient('Paisagem');await expect(offset(2),'90');
      await click('organizer-prev');await expect("document.querySelector('[data-testid=organizer-page-2]').dataset.position",'1');
      await orient('Paisagem');
      dialog.showSaveDialog=async()=>({canceled:false,filePath:newDefaultsCopy});await click('organizer-save');await expect(present('organizer-dialog'),false);
      assert.ok(fs.statSync(newDefaultsCopy).size>1000);assert.deepEqual(fs.readFileSync(newDefaultsSource),original);
      dialog.showOpenDialog=async()=>({canceled:false,filePaths:[newDefaultsCopy]});await click('quick-open');await activePage(1);await expect(present('pdf-continuous'),true);await expect(fitReady('page'),true);
      await expect("document.querySelector('[data-testid=pdf-text]').textContent.includes('BRAVO')",true);
      await expect("(()=>{const c=document.querySelector('[data-testid=pdf-paper] canvas');return c.width>c.height;})()",true);
      await expect("document.querySelector('[data-testid=pdf-paper]').dataset.rotation",'180');
      await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await click('home-tab');
    }finally{dialog.showOpenDialog=open;dialog.showSaveDialog=save;}
  });
  const advSource=join(__dirname,'../../resources/fixtures/estudo_organizador.pdf');
  const advHashes=[advSource,fixtureA,fixtureB].map(p=>fs.readFileSync(p).toString('base64'));
  const advClose=async()=>{await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");await expect("document.querySelectorAll('.tab-pair').length",0);await click('home-tab');};
  const advOpen=async(paths)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:paths});await click('quick-open');await expect("document.querySelectorAll('.tab-pair').length",paths.length);await expect("!document.querySelector('.open-notice[role=status]')",true);};
  const advDialog=async()=>{await click('quick-organizer');await expect(present('organizer-delete'),true);};
  const advInput=async(id,value)=>run("(()=>{const e=document.querySelector('[data-testid="+id+"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,"+JSON.stringify(String(value))+");e.dispatchEvent(new Event('input',{bubbles:true}));})()");
  const advSave=async(names,button='organizer-save')=>{let i=0;dialog.showSaveDialog=async()=>({canceled:false,filePath:names[i++]});await click(button);await expect(present('organizer-dialog'),false,2400);assert.equal(i,names.length);for(const p of names)assert.ok(fs.statSync(p).size>100);};
  const advCount=n=>expect("document.querySelectorAll('.organizer-thumb').length",n);
  const advVerify=async(path,terms)=>{await advClose();await advOpen([path]);await chooseLayout('single');
    await expect("document.querySelector('[data-testid=pdf-pagination]')?.textContent",' / '+terms.length);
    for(let i=0;i<terms.length;i++){await setPage(i+1);await activePage(i+1);await expect("document.querySelector('[data-testid=pdf-text]').textContent.includes("+JSON.stringify(terms[i])+")",true);}
  };
  await check('f404_excluir_duplicar_preservar_texto_sumario',async()=>{
    const open=dialog.showOpenDialog,save=dialog.showSaveDialog,output=join(tempProfile,'f404-edited.pdf');
    try{
      await advClose();await advOpen([advSource]);await advDialog();await advCount(3);
      await click('organizer-page-2');await click('organizer-duplicate');await advCount(4);
      await click('organizer-page-3');await click('organizer-delete');await advCount(3);
      await advSave([output]);await advVerify(output,['ALFA','BRAVO','BRAVO']);
      await advClose();await advOpen([advSource]);await advDialog();await click('organizer-delete');await click('organizer-delete');await advCount(1);
      await expect("document.querySelector('[data-testid=organizer-delete]').disabled",true);
      await click('organizer-reset');await advCount(3);await click('organizer-close');await advClose();
      assert.deepEqual([advSource,fixtureA,fixtureB].map(p=>fs.readFileSync(p).toString('base64')),advHashes);
    }finally{dialog.showOpenDialog=open;dialog.showSaveDialog=save;}
  });
  await check('f404_extracao_intervalo_e_divisao_duas_copias',async()=>{
    const open=dialog.showOpenDialog,save=dialog.showSaveDialog,output=join(tempProfile,'f404-extract.pdf'),part1=join(tempProfile,'f404-part1.pdf'),part2=join(tempProfile,'f404-part2.pdf');
    try{
      await advClose();await advOpen([advSource]);await advDialog();
      await advInput('organizer-extract-range','1,1');await click('organizer-extract');await expect("document.querySelector('[data-testid=organizer-message]').textContent.includes('repetidas')",true);
      await advInput('organizer-extract-range','3,1');await advSave([output],'organizer-extract');await advVerify(output,['CHARLIE','ALFA']);
      await advClose();await advOpen([advSource]);await advDialog();await advInput('organizer-split-at','1');
      await advSave([part1,part2],'organizer-split');await advVerify(part1,['ALFA']);await advVerify(part2,['BRAVO','CHARLIE']);await advClose();
      assert.deepEqual(fs.readFileSync(advSource).toString('base64'),advHashes[0]);
    }finally{dialog.showOpenDialog=open;dialog.showSaveDialog=save;}
  });
  await check('f404_inserir_e_unir_pdfs_abertos',async()=>{
    const open=dialog.showOpenDialog,save=dialog.showSaveDialog,output=join(tempProfile,'f404-insert.pdf'),merged=join(tempProfile,'f404-merged.pdf');
    try{
      await advClose();await advOpen([fixtureA,advSource]);await advDialog();await advInput('organizer-insert-range','2');await click('organizer-page-1');
      await click('organizer-insert');await advCount(4);await advSave([output]);await advVerify(output,['ALFA','termo comum','BRAVO','CHARLIE']);
      await advClose();await advOpen([advSource,fixtureB]);await advDialog();await click('organizer-merge');await advCount(5);await advSave([merged]);
      await advClose();await advOpen([merged]);await chooseLayout('single');await expect("document.querySelector('[data-testid=pdf-pagination]')?.textContent",' / 5');await setPage(3);await activePage(3);await expect("document.querySelector('[data-testid=pdf-text]').textContent.includes('ALFA')",true);await setPage(5);await activePage(5);await expect("document.querySelector('[data-testid=pdf-text]').textContent.includes('CHARLIE')",true);await advClose();
      assert.deepEqual([advSource,fixtureA,fixtureB].map(p=>fs.readFileSync(p).toString('base64')),advHashes);
    }finally{dialog.showOpenDialog=open;dialog.showSaveDialog=save;}
  });
  await check('f404_divisao_cancelamento_parcial_sem_apagar_copia_e_bloqueio',async()=>{
    const open=dialog.showOpenDialog,save=dialog.showSaveDialog,part=join(tempProfile,'f404-partial.pdf');
    try{
      const blocked=join(__dirname,'../../resources/fixtures/estudo_impressao_bloqueada.pdf');
      await advClose();await advOpen([blocked,advSource]);await advDialog();await click('organizer-merge');await expect("document.querySelector('[data-testid=organizer-message]')?.textContent.includes('protegido')",true);await advCount(3);
      let n=0;dialog.showSaveDialog=async()=>++n===1?{canceled:false,filePath:part}:{canceled:true};
      await click('organizer-split');await expect("document.querySelector('[data-testid=organizer-message]')?.textContent.includes('Já salvo: f404-partial.pdf')&&document.querySelector('[data-testid=organizer-message]')?.textContent.includes('cancelado')",true);assert.ok(fs.statSync(part).size>100);await click('organizer-close');await advClose();
    }finally{dialog.showOpenDialog=open;dialog.showSaveDialog=save;}
  });
  const processSource=join(__dirname,'../../resources/fixtures/estudo_recorte_otimizacao.pdf'),scanSource=join(__dirname,'../../resources/fixtures/estudo_compactacao_scan.pdf');
  const protectedSource=join(__dirname,'../../resources/fixtures/estudo_impressao_bloqueada.pdf');
  const sourceHashes=[processSource,scanSource,protectedSource,advSource].map(p=>fs.readFileSync(p).toString('base64'));
  const procOpen=async(path)=>{await advClose();await advOpen([path]);await chooseLayout('single');await activePage(1);await click('quick-processing');await expect(present('processing-dialog'),true);};
  const procReady=async()=>{await expect("!document.querySelector('[data-testid=processing-generate]')?.disabled",true);};
  const procResult=async()=>{await click('processing-generate');try{await expect(present('processing-result'),true,600);}catch(e){throw Error((await run("document.querySelector('[data-testid=processing-message]')?.textContent"))||e.message);}};
  const procSave=async(path)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:path});await click('processing-save');await expect(present('processing-dialog'),false,600);assert.ok(fs.statSync(path).size>100);};
  const procMessage=msg=>expect("document.querySelector('[data-testid=processing-message]')?.textContent.includes("+JSON.stringify(msg)+")",true,600);
  await check('f405_recorte_previa_intervalo_validacao_e_texto',async()=>{
    const open=dialog.showOpenDialog,save=dialog.showSaveDialog,out=join(tempProfile,'f405-recorte.pdf');
    try{
      await procOpen(processSource);await procReady();
      await advInput('processing-margin-left','10');await advInput('processing-margin-top','10');
      await expect(present('processing-overlay'),true);await advInput('processing-range','1,1');await click('processing-generate');await procMessage('repetidas');
      await advInput('processing-range','1');await procResult();dialog.showSaveDialog=async()=>({canceled:true});await click('processing-save');await procMessage('cancelado');await expect(present('processing-result'),true);
      await procSave(out);await advVerify(out,['RECORTE ALFA','RECORTE BRAVO']);
      await activePage(2);await expect(paperExpr+'.dataset.rotation','90');await advClose();
    }finally{dialog.showOpenDialog=open;dialog.showSaveDialog=save;}
  });
  await check('f405_recorte_todas_rotacao_e_preserva_sumario',async()=>{
    const open=dialog.showOpenDialog,save=dialog.showSaveDialog,out=join(tempProfile,'f405-recorte-todas.pdf');
    try{
      await procOpen(advSource);await procReady();await advInput('processing-margin-left','5');await advInput('processing-margin-right','5');await advInput('processing-margin-top','5');await advInput('processing-margin-bottom','5');
      await click('processing-all');await click('processing-next');await procReady();await procResult();await procSave(out);
      await advVerify(out,['ALFA','BRAVO','CHARLIE']);await advClose();
    }finally{dialog.showOpenDialog=open;dialog.showSaveDialog=save;}
  });
  await check('f405_otimizacao_reduz_sem_rasterizar_e_bloqueia_sobrescrita',async()=>{
    const open=dialog.showOpenDialog,save=dialog.showSaveDialog,out=join(tempProfile,'f405-otimizado.pdf');
    try{
      await procOpen(processSource);await procReady();await click('processing-mode-optimize');await procResult();await expect("document.querySelector('[data-testid=processing-result]').textContent.includes('Economia:')",true);
      dialog.showSaveDialog=async()=>({canceled:false,filePath:processSource});await click('processing-save');await procMessage('já existe');await procSave(out);
      assert.ok(fs.statSync(out).size<fs.statSync(processSource).size);await advVerify(out,['RECORTE ALFA','RECORTE BRAVO']);await advClose();
      await procOpen(fixtureA);await procReady();await click('processing-mode-optimize');await click('processing-generate');await procMessage('Nenhuma redução');await expect("document.querySelector('[data-testid=processing-save]').disabled",true);await click('processing-close');await advClose();
    }finally{dialog.showOpenDialog=open;dialog.showSaveDialog=save;}
  });
  await check('f405_compactacao_tres_qualidades_rotacao_e_economia',async()=>{
    const open=dialog.showOpenDialog,save=dialog.showSaveDialog;
    try{
      const sizes=[];
      for(const q of ['high','balanced','small']){
        const out=join(tempProfile,'f405-scan-'+q+'.pdf');await procOpen(scanSource);await procReady();await click('processing-mode-scan');await expect("document.querySelector('[data-testid=processing-generate]').disabled",true);
        await selectValue('processing-quality',q);await click('processing-confirm');await procResult();await procSave(out);
        sizes.push(fs.statSync(out).size);assert.ok(sizes.at(-1)<fs.statSync(scanSource).size);
        await advClose();await advOpen([out]);await chooseLayout('single');await activePage(1);await expect("document.querySelector('[data-testid=pdf-pagination]')?.textContent",' / 2');await setPage(2);await activePage(2);await expect(paperExpr+'.dataset.rotation','90');await advClose();
      }
      assert.ok(sizes[0]>sizes[1]&&sizes[1]>sizes[2],JSON.stringify(sizes));
    }finally{dialog.showOpenDialog=open;dialog.showSaveDialog=save;}
  });
  await check('f405_compactacao_bloqueia_texto_protegidos_e_preserva_origens',async()=>{
    const open=dialog.showOpenDialog,save=dialog.showSaveDialog;
    try{
      await procOpen(processSource);await procReady();await click('processing-mode-scan');await click('processing-confirm');await click('processing-generate');await procMessage('texto selecionável');await expect("document.querySelector('[data-testid=processing-save]').disabled",true);await click('processing-close');
      await procOpen(protectedSource);await expect("document.querySelector('[data-testid=processing-blocked]')?.textContent.includes('protegido')",true);await click('processing-close');await advClose();
      assert.deepEqual([processSource,scanSource,protectedSource,advSource].map(p=>fs.readFileSync(p).toString('base64')),sourceHashes);
    }finally{dialog.showOpenDialog=open;dialog.showSaveDialog=save;}
  });
  const setLabMode=async enabled=>{
    await click('about-open');await expect(present('about-lab-toggle'),true);
    if((await run("document.querySelector('[data-testid=about-lab-toggle]')?.getAttribute('aria-pressed')"))!==String(enabled))await click('about-lab-toggle');
    await click('about-close');await expect(present('about-dialog'),false);
  };
  await setLabMode(true);
  await require('./quality-phase5.cjs').runPhase5Checks({run,check,expect,click,present,dialog,tempProfile,editorLab,structureLab,epubEditor});
  await require('./quality-phase6.cjs').runPhase6Checks({run,check,expect,click,present});
  await require('./quality-ocr-pdf.cjs').runOcrPdfChecks({run,check,expect,click,present,dialog,tempProfile,advOpen,advClose,chooseLayout,setPage,activePage,setSearch,searchCount});
  await require('./quality-ocr-preprocess.cjs').runOcrPreprocessChecks({run,check,expect,click,present});
  await require('./quality-ocr-batch.cjs').runOcrBatchChecks({run,check,expect,click,present,dialog,tempProfile});
  await require('./quality-pdf-conversion.cjs').runConversionChecks({run,check,expect,click,present,dialog,tempProfile,advOpen,advClose});
  await require('./quality-office.cjs').runOfficeChecks({run,check,expect,click,present,dialog,tempProfile,advOpen,advClose,chooseLayout,activePage});
  await require('./quality-archive.cjs').runArchiveChecks({run,check,expect,click,present,dialog,tempProfile,advOpen,advClose,chooseLayout,activePage});
  await require('./quality-password.cjs').runPasswordChecks({run,check,expect,click,present,dialog,advClose,advOpen});
  await require('./quality-protection.cjs').runProtectionChecks({run,check,expect,click,present,dialog,tempProfile,advClose});
  await require('./quality-sanitization.cjs').runSanitizationChecks({run,check,expect,click,present,dialog,tempProfile,advClose});
  await require('./quality-signature.cjs').runSignatureChecks({run,check,expect,click,present,dialog,tempProfile,advClose});
  await require('./quality-signature-validation.cjs').runSignatureValidationChecks({run,check,expect,click,present,dialog,tempProfile,advClose});
  await require('./quality-forms.cjs').runFormChecks({run,check,expect,click,present,dialog,tempProfile,advClose});
  await require('./quality-pipeline.cjs').runPipelineChecks({run,check,expect,click,present,dialog,tempProfile,advClose});
  await require('./quality-ai-local.cjs').runAiChecks({run,check,expect,click,present,advClose});
  await require('./quality-ai-semantic.cjs').runSemanticChecks({run,check,expect,click,present,advClose});
  await require('./quality-ai-generative.cjs').runGenerativeChecks({run,check,expect,click,present,advClose});
  await require('./quality-ai-study.cjs').runStudyChecks({run,check,expect,click,present,advClose,dialog,tempProfile});
  await require('./quality-ai-materials.cjs').runMaterialChecks({run,check,expect,click,present,advClose,dialog,tempProfile});
  await require('./quality-ai-index.cjs').runIndexChecks({run,check,expect,click,present,advClose,dialog});
  await setLabMode(false);
  await require('./quality-branding.cjs').runBrandingChecks({win,run,check,expect,click});
  await require('./quality-menu.cjs').runMenuChecks({win,run,check,expect,click});
  await require('./quality-accessibility.cjs').runAccessibilityChecks({win,run,check,expect,click,advOpen,advClose,fixtureA,epub3});
  await require('./quality-robustness.cjs').runRobustnessChecks({app,win,run,check,expect,click,dialog,pdfService,advClose,startupReadyMs});
  await require('./quality-reading-f1002b.cjs').runReadingChecks({run,check,expect,click,dialog,advOpen,advClose,chooseLayout,pdfService});
  await require('./quality-catalog-f1002c.cjs').runCatalogChecks({run,check,expect,click,selectValue,orgInput,advOpen,advClose,store,dialog,tempProfile});
  await setLabMode(true);
  await require('./quality-workflow-f1002def.cjs').runWorkflowChecks({run,check,expect,click,present,selectValue,orgInput,advOpen,advClose,dialog,tempProfile,fixtureA});
  await require('./quality-performance-f1003.cjs').runPerformanceChecks({app,run,check,expect,click,advOpen,advClose,pdfService});
  await require('./quality-evidence-f1004.cjs').runEvidenceChecks({run,check,expect,click,present,advClose,dialog});
  await setLabMode(false);
  await check('motores_carregados_sob_demanda',async()=>{
    for(const name of ['pdf-module-','epub-module-','pdf.worker'])assert.ok([...requestedAssets].some(n=>n.startsWith('assets/'+name)),name);
  });
  dialog.showOpenDialog=originalDialog;
  const approved=checks.every(c=>c.status==='PASS');
  console.log(JSON.stringify({version:'F10-04',sqlite:store.version(),electron:process.versions.electron,chromium:process.versions.chrome,checks,approved},null,2));
  store.close();store=null;app.exit(approved?0:1);
}
if(!testMode&&!app.requestSingleInstanceLock({pdf:externalEnabled?parseExternal(process.argv):[]})){app.quit();}else app.whenReady().then(start).catch(e=>{console.error('Falha na fundação:',e.message);app.exit(1);});
app.on('second-instance',(_event,argv,_cwd,extra)=>{if(externalEnabled){if(Array.isArray(extra?.pdf)&&extra.pdf.length===1)externalQueue.add(['MarcialReader.exe','--mr-open-pdf',extra.pdf[0]]);else externalQueue.add(argv);}if(win&&!win.isDestroyed()){if(win.isMinimized())win.restore();win.focus();}});
app.on('window-all-closed',()=>app.quit());
app.on('will-quit',()=>{pdfService?.reset();semanticService?.reset();generativeService?.reset();ocrLab?.reset();ocrPdfLab?.reset();ocrPrepLab?.reset();ocrBatchLab?.reset();officeService?.reset();protectionService?.reset();sanitizationService?.reset();signatureService?.reset();signatureValidationService?.reset();formService?.reset();pipelineService?.reset();editorLab?.reset();structureLab?.reset();epubEditor?.reset();if(store){store.close();store=null;}});
// Best-effort cleanup of isolated profile only (normal userData never removed).
process.on('exit',()=>{if(tempProfile)try{fs.rmSync(tempProfile,{recursive:true,force:true,maxRetries:1});}catch{}});
