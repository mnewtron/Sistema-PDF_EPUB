const { app, BrowserWindow, dialog, ipcMain, protocol, net, session } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {createDirectoryPreference} = require('./directory-preference.cjs');
const trace = typeof process !== 'undefined' && process.env.MR018_DIAGNOSTICO === '1'
  ? require('./diagnostico-mr018.cjs').install(app) : () => {};
const origin = 'marcial://reader';
const limit = 100 * 1024 * 1024;
const totalLimit = 150 * 1024 * 1024;
const maxTabs = 5;
class PdfInputError extends Error {}
let win, opening=false;
app.setName('MarcialReader PoC');
protocol.registerSchemesAsPrivileged([{scheme:'marcial', privileges:{standard:true,secure:true,supportFetchAPI:true,codeCache:true}}]);
app.whenReady().then(() => {
  const root = path.resolve(__dirname,'../dist');
  const directoryPreference = createDirectoryPreference(app.getPath('userData'));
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
  ipcMain.handle('pdf:open',async (event,budget)=>{
    if (!win || event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame || event.senderFrame.url !== origin+'/index.html') return {error:'Origem não autorizada.'};
    if(opening) return {error:'Já existe uma abertura em andamento.'};
    if(!budget || !Number.isSafeInteger(budget.slots) || budget.slots<1 || budget.slots>maxTabs || !Number.isSafeInteger(budget.remainingBytes) || budget.remainingBytes<5 || budget.remainingBytes>totalLimit) return {error:'Limite de abertura inválido ou sem espaço disponível.'};
    opening=true;
    trace('abertura_inicio',{slots:budget.slots,remainingBytes:budget.remainingBytes});
    try {
      const defaultPath=await directoryPreference.get(app.getPath('documents'));
      const result = await dialog.showOpenDialog(win,{title:'Abrir PDFs de teste',...(defaultPath?{defaultPath}:{}),properties:['openFile','multiSelections'],filters:[{name:'PDF',extensions:['pdf']}]});
      if(result.canceled || !result.filePaths.length) return null;
      const paths=[...new Set(result.filePaths)];
      trace('selecao',{quantidade:paths.length});
      await directoryPreference.remember(paths[0]);
      if(paths.length>budget.slots) return {error:`Selecione até ${budget.slots} PDF(s) para as abas disponíveis. Nenhum documento novo foi aberto.`};
      let remaining=budget.remainingBytes;
      const files=[],errors=[];
      for(const file of paths){
        const name=path.basename(file);let handle;
        try{
          if(path.extname(file).toLowerCase()!=='.pdf') throw new PdfInputError('extensão inválida');
          // Evita abrir diretórios ou outros tipos especiais; confirma também no handle.
          if(!(await fs.stat(file)).isFile()) throw new PdfInputError('não é um arquivo regular');
          handle=await fs.open(file,'r');
          const stat=await handle.stat();
          trace('arquivo_tamanho',{bytes:stat.size});
          if(!stat.isFile()||stat.size<5||stat.size>limit) throw new PdfInputError('PDF inválido ou acima de 100 MiB');
          if(stat.size>remaining) throw new PdfInputError('limite agregado de 150 MiB');
          const bytes=Buffer.alloc(stat.size);let pos=0;
          while(pos<bytes.length){const {bytesRead}=await handle.read(bytes,pos,bytes.length-pos,pos);if(!bytesRead)break;pos+=bytesRead;}
          if(pos!==bytes.length||(await handle.stat()).size!==stat.size||!bytes.subarray(0,1024).includes(Buffer.from('%PDF-'))) throw new PdfInputError('cabeçalho PDF inválido ou arquivo alterado durante leitura');
          files.push({name,bytes:Uint8Array.from(bytes)});remaining-=bytes.length;
        }catch(err){
          // Não devolver caminhos locais nem mensagens de exceções do sistema.
          const detail=err instanceof PdfInputError ? err.message : 'não foi possível ler o arquivo';
          errors.push(`${name}: ${detail}.`);
        }finally{if(handle)await handle.close().catch(()=>{});}
      }
      trace('lote_lido',{validos:files.length,rejeitados:errors.length,bytes:files.reduce((n,f)=>n+f.bytes.byteLength,0)});
      return {files,errors};
    }catch{return {error:'Não foi possível abrir os arquivos selecionados.'};}
    finally{opening=false;trace('abertura_fim');}
  });
  win.loadURL(origin+'/index.html').catch(err=>console.error('Falha ao carregar a interface:',err.message));
}).catch(err=>{console.error(err.message);app.quit();});
app.on('window-all-closed',()=>app.quit());
