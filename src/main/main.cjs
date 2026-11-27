'use strict';
const startTime=performance.now();
const {app, BrowserWindow, protocol, session, ipcMain, dialog} = require('electron');
const {join, resolve, extname} = require('node:path');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const assert = require('node:assert/strict');
const http = require('node:http');
const {ORIGIN, CSP, MIME, assetKey, shouldPermit, webPreferences} = require('./security.cjs');
const {openStore,DEFAULTS}=require('./store.cjs');
const {CHANNELS,createHandlers}=require('./preferences-ipc.cjs');
const {createPdfService}=require('./pdf-service.cjs');
const quality = process.argv.includes('--mr-quality');
const quickQuality = quality&&process.argv.includes('--mr-quick');
const startupOnly = quality&&process.argv.includes('--mr-startup-only');
const smoke = process.argv.includes('--mr-smoke');
const testMode=smoke||quality;
const partition = testMode ? 'marcialreader-shell-smoke' : 'persist:marcialreader-shell-v1';
app.setName('MarcialReader');
const tempProfile=testMode?fs.mkdtempSync(join(require('node:os').tmpdir(),'marcialreader-qa-')):null;
app.setPath('userData', tempProfile||join(app.getPath('appData'), 'MarcialReader-Development'));
protocol.registerSchemesAsPrivileged([{scheme:'marcialreader',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true}}]);
const dir = resolve(__dirname,'../../dist');
let win;
let ses;
let store;
let pdfService;
const requestedAssets=new Set();
function localFiles(){
  const files = new Map();
  const index = join(dir,'index.html');
  if (!fs.lstatSync(index).isFile()) throw Error('Execute npm.cmd run build primeiro.');
  files.set('index.html', index);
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
  pdfService=createPdfService(dialog,()=>win,store);
  ipcMain.handle('mr:pdf:open',pdfService.open);
  ipcMain.handle('mr:pdf:release',pdfService.release);
  ipcMain.handle('mr:documents:open',pdfService.openDocuments);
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
    title:'MarcialReader',show:!smoke&&(!quality||!quickQuality),width:1100,height:720,minWidth:760,minHeight:520,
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
  win.webContents.on('did-start-navigation',(details)=>{if(details.isMainFrame&&!details.isSameDocument)pdfService.reset();});
  await win.loadURL(ORIGIN);
  if (smoke) await runSmoke();
  else if(quality){const {runQuality}=require('./quality-run.cjs');const result=await runQuality({app,win,store,dialog,startTime,quick:quickQuality,startupOnly,requestedAssets});console.log('MR_QUALITY_JSON '+JSON.stringify(result));store.close();store=null;app.exit(result.complete?0:1);}
}
async function runSmoke(){

  const checks=[];
  const run=code=>win.webContents.executeJavaScript(code);
  const check=async(id,fn)=>{try{await fn();checks.push({id,status:'PASS'});}catch(e){checks.push({id,status:'FAIL',detail:String(e.message).slice(0,200)});}};
  await check('janela_e_react',async()=>{
    assert.equal(win.webContents.getURL(),ORIGIN);
    for(let i=0;i<50;i++){
      if(await run("document.querySelector('h1')?.textContent")==='MarcialReader')break;
      await new Promise(ok=>setTimeout(ok,100));
    }
    assert.equal(await run("document.querySelector('h1')?.textContent"),'MarcialReader');
    assert.equal(await run("document.querySelector('[data-testid=stage]')?.textContent"),'Interface principal 0.1.0');
  });
  await check('motores_nao_carregados_no_inicio',async()=>{
    assert.ok(![...requestedAssets].some(n=>/assets\/(?:pdf-module-|epub-module-|pdf\.worker)/.test(n)));
  });
  await check('renderer_isolado_api_minima',async()=>{
    assert.equal(await run("typeof require==='undefined' && typeof process==='undefined' && Object.keys(window.marcialReader).sort().join(',')==='loadEpubState,loadPreferences,openDocuments,openPdf,releasePdf,saveEpubState,savePreferences'"),true);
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
  const expect = async(code,expected)=>{
    for(let i=0;i<160;i++){
      if((await run(code))===expected)return;
      await new Promise(ok=>setTimeout(ok,50));
    }
    assert.equal(await run(code),expected,code);
  };
  const click = async(id)=>run("document.querySelector('[data-testid="+id+"]')?.click()");
  const present = id=>"!!document.querySelector('[data-testid="+id+"]')";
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
    await click('quick-open');
    await expect("document.querySelectorAll('.tab-pair').length",2);
    await expect("document.querySelector('[data-testid=pdf-paper]')?.dataset.ready",'true');
    await expect("document.querySelector('[data-testid=pdf-text]')?.textContent?.includes('termo comum')",true);
    await expect("document.querySelector('[data-testid=pdf-pagination]')?.textContent",' / 2');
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
    await click('quick-open');await expect("document.querySelectorAll('.tab-pair').length",2);
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");
    await expect("document.querySelectorAll('.tab-pair').length",0);
    await expect("document.querySelector('h1').textContent",'MarcialReader');
  });
  await check('pdf_cinco_abas_e_reabertura',async()=>{
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[fixtureA,fixtureB]});
    for(let i=1;i<=3;i++){await click('quick-open');await expect("document.querySelectorAll('.tab-pair').length",Math.min(i*2,5));await expect("document.querySelector('[data-testid=pdf-paper]')?.dataset.ready",'true');}
    await expect("document.querySelector('[data-testid=quick-open]').disabled",true);
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");
    await expect("document.querySelectorAll('.tab-pair').length",0);
    await click('quick-open');await expect("document.querySelectorAll('.tab-pair').length",2);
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
    await click('quick-open');await expect("document.querySelectorAll('.tab-pair').length",3);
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
    await click('quick-open');await expect("document.querySelectorAll('.tab-pair').length",3);
    await expect("("+bookText+").includes('Capítulo 2')",true);await expect("document.querySelector('[data-testid=epub-font]').value",'18');await expect("document.querySelector('[data-testid=epub-family]').value",'arial');await expect("document.querySelector('[data-testid=epub-paper]').dataset.paper",'dark');await expect("document.querySelector('[data-testid=epub-margin]').value",'64');
  });
  await check('epub_conteudo_ativo_bloqueado_e_invalidos',async()=>{
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[invalid,badPath,hostile]});
    await click('quick-open');await expect("document.querySelectorAll('.tab-pair').length",4);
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
    await click('quick-open');await expect("document.querySelectorAll('.tab-pair').length",5);
    await expect("document.querySelector('[data-testid=quick-open]').disabled",true);
    await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");
    await expect("document.querySelectorAll('.tab-pair').length",0);
    await expect("document.querySelector('h1').textContent",'MarcialReader');
    // Recarregar a janela e reabrir pelo mesmo conteúdo: preferência/posição vêm do SQLite.
    await win.loadURL(ORIGIN);await expect(present('shell'),true);
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[epub3]});
    await click('quick-open');await expect(present('epub-reader'),true);
    await expect("("+bookText+").includes('Capítulo 2')",true);await expect("document.querySelector('[data-testid=epub-font]').value",'18');
    await run("document.querySelector('.close-tab').click()");await expect("document.querySelectorAll('.tab-pair').length",0);
  });
  await check('motores_carregados_sob_demanda',async()=>{
    for(const name of ['pdf-module-','epub-module-','pdf.worker'])assert.ok([...requestedAssets].some(n=>n.startsWith('assets/'+name)),name);
  });
  dialog.showOpenDialog=originalDialog;
  const approved=checks.every(c=>c.status==='PASS');
  console.log(JSON.stringify({version:'F1-05B',sqlite:store.version(),electron:process.versions.electron,chromium:process.versions.chrome,checks,approved},null,2));
  store.close();store=null;app.exit(approved?0:1);
}
if(!testMode&&!app.requestSingleInstanceLock()){app.quit();}else app.whenReady().then(start).catch(e=>{console.error('Falha na fundação:',e.message);app.exit(1);});
app.on('second-instance',()=>{if(win&&!win.isDestroyed()){if(win.isMinimized())win.restore();win.focus();}});
app.on('window-all-closed',()=>app.quit());
app.on('will-quit',()=>{if(store){store.close();store=null;}});
// Best-effort cleanup of isolated profile only (normal userData never removed).
process.on('exit',()=>{if(tempProfile)try{fs.rmSync(tempProfile,{recursive:true,force:true,maxRetries:1});}catch{}});
