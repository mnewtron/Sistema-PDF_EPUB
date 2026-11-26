const { app, BrowserWindow, dialog, ipcMain, protocol, net, session } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const origin = 'marcial://reader';
const limit = 100 * 1024 * 1024;
let win;
app.setName('MarcialReader PoC');
protocol.registerSchemesAsPrivileged([{scheme:'marcial', privileges:{standard:true,secure:true,supportFetchAPI:true,codeCache:true}}]);
app.whenReady().then(() => {
  const root = path.resolve(__dirname,'../dist');
  protocol.handle('marcial', async req => {
    try {
      const url = new URL(req.url);
      if (url.host !== 'reader' || req.method !== 'GET') return new Response('Forbidden',{status:403});
      const file = path.resolve(root, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
      const rel = path.relative(root,file);
      if (!rel || rel === '..' || rel.startsWith('..'+path.sep) || path.isAbsolute(rel)) return new Response('Forbidden',{status:403});
      return await net.fetch(pathToFileURL(file).href);
    } catch { return new Response('Not found',{status:404}); }
  });
  session.defaultSession.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(_details,cb)=>cb({cancel:true}));
  session.defaultSession.setPermissionRequestHandler((_wc,_permission,cb)=>cb(false));
  session.defaultSession.setPermissionCheckHandler(()=>false);
  win = new BrowserWindow({width:1200,height:780,minWidth:800,minHeight:550,show:true,autoHideMenuBar:true,backgroundColor:'#EEF5FC',webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true,webviewTag:false}});
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',e=>e.preventDefault());
  win.webContents.on('will-attach-webview',e=>e.preventDefault());
  ipcMain.handle('pdf:open',async event=>{
    if (!win || event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame || event.senderFrame.url !== origin+'/index.html') return {error:'Origem não autorizada.'};
    let handle;
    try {
      const result = await dialog.showOpenDialog(win,{title:'Abrir PDF de teste',properties:['openFile'],filters:[{name:'PDF',extensions:['pdf']}]});
      if(result.canceled || !result.filePaths[0]) return null;
      const file = result.filePaths[0];
      if(path.extname(file).toLowerCase()!=='.pdf') return {error:'Selecione um arquivo PDF.'};
      handle=await fs.open(file,'r');
      const stat=await handle.stat();
      if(!stat.isFile() || stat.size < 5 || stat.size > limit) return {error:'PDF inválido ou acima de 100 MiB.'};
      const bytes=Buffer.alloc(stat.size); let pos=0;
      while(pos<bytes.length){const {bytesRead}=await handle.read(bytes,pos,bytes.length-pos,pos);if(!bytesRead)break;pos+=bytesRead;}
      if(pos!==bytes.length || !bytes.subarray(0,1024).includes(Buffer.from('%PDF-'))) return {error:'Cabeçalho PDF inválido ou arquivo alterado durante leitura.'};
      return {name:path.basename(file),bytes:Uint8Array.from(bytes)};
    }catch{return {error:'Não foi possível ler o arquivo selecionado.'};}
    finally{if(handle)await handle.close().catch(()=>{});}
  });
  win.loadURL(origin+'/index.html').catch(err=>console.error('Falha ao carregar a interface:',err.message));
}).catch(err=>{console.error(err.message);app.quit();});
app.on('window-all-closed',()=>app.quit());
