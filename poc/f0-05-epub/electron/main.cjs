const {app,BrowserWindow,dialog,ipcMain,protocol,net,session}=require('electron');
const fs=require('node:fs/promises');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {createHash}=require('node:crypto');
const {validateArchive,limits}=require('./archive.cjs');
const {createDirectoryPreference}=require('./directory-preference.cjs');
const origin='marcial-epub://reader';
let win,opening=false;
app.setName('MarcialReader PoC EPUB');
protocol.registerSchemesAsPrivileged([{scheme:'marcial-epub',privileges:{standard:true,secure:true,supportFetchAPI:true,codeCache:true}}]);
app.whenReady().then(()=>{
  const root=path.resolve(__dirname,'../dist');
  const directoryPreference=createDirectoryPreference(app.getPath('userData')); 
  protocol.handle('marcial-epub',async req=>{
    try{
      const u=new URL(req.url);if(u.host!=='reader'||req.method!=='GET')return new Response('Forbidden',{status:403});
      const file=path.resolve(root,'.'+decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname));
      const rel=path.relative(root,file);
      if(!rel||rel==='..'||rel.startsWith('..'+path.sep)||path.isAbsolute(rel))return new Response('Forbidden',{status:403});
      return await net.fetch(pathToFileURL(file).href);
    }catch{return new Response('Not found',{status:404});}
  });
  session.defaultSession.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*','ftp://*/*']},(_d,cb)=>cb({cancel:true}));
  session.defaultSession.setPermissionRequestHandler((_wc,_p,cb)=>cb(false));
  session.defaultSession.setPermissionCheckHandler(()=>false);
  win=new BrowserWindow({width:1200,height:780,minWidth:800,minHeight:550,autoHideMenuBar:true,backgroundColor:'#EEF5FC',webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true,webviewTag:false}});
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',e=>e.preventDefault());
  win.webContents.on('will-attach-webview',e=>e.preventDefault());
  win.webContents.on('will-frame-navigate',e=>{if(e.isMainFrame || !['about:blank','about:srcdoc'].includes(e.url) && !e.url.startsWith('blob:'+origin+'/'))e.preventDefault();});
  ipcMain.handle('epub:open',async event=>{
    if(!win||event.sender!==win.webContents||event.senderFrame!==win.webContents.mainFrame||event.senderFrame.url!==origin+'/index.html')return {error:'Origem não autorizada.'};
    if(opening)return {error:'Já existe uma abertura em andamento.'};
    opening=true;let handle;
    try{
      const defaultPath=await directoryPreference.get(app.getPath('documents'));
      const result=await dialog.showOpenDialog(win,{title:'Abrir EPUB de teste',...(defaultPath?{defaultPath}:{}),properties:['openFile'],filters:[{name:'EPUB',extensions:['epub']}]});
      if(result.canceled||!result.filePaths[0])return null;
      const file=result.filePaths[0];if(path.extname(file).toLowerCase()!=='.epub')return {error:'Selecione um EPUB.'};
      await directoryPreference.remember(file);
      handle=await fs.open(file,'r');const stat=await handle.stat();
      if(!stat.isFile()||stat.size<4||stat.size>limits.compressed)return {error:'Arquivo inválido ou acima de 50 MiB.'};
      const bytes=Buffer.alloc(stat.size);let pos=0;
      while(pos<bytes.length){const r=await handle.read(bytes,pos,bytes.length-pos,pos);if(!r.bytesRead)break;pos+=r.bytesRead;}
      if(pos!==bytes.length)return {error:'Arquivo alterado durante a leitura.'};
      try{await validateArchive(bytes);}catch(e){return {error:e.message};}
      return {name:path.basename(file),id:createHash('sha256').update(bytes).digest('hex'),bytes:Uint8Array.from(bytes)};
    }catch{return {error:'Não foi possível ler o EPUB selecionado.'};}
    finally{if(handle)await handle.close().catch(()=>{});opening=false;}
  });
  win.loadURL(origin+'/index.html').catch(e=>console.error('Falha na interface:',e.message));
}).catch(e=>{console.error(e.message);app.quit();});
app.on('window-all-closed',()=>app.quit());
