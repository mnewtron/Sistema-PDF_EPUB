'use strict';
const {app,BrowserWindow,ipcMain,protocol,session,dialog}=require('electron');
const path=require('node:path');
const fs=require('node:fs');
const fsp=require('node:fs/promises');
const os=require('node:os');
const assert=require('node:assert/strict');
const http=require('node:http');
const {createBroker,saveExclusive}=require('./broker.cjs');
const arg=name=>process.argv.find(s=>s.startsWith('--'+name+'='))?.slice(name.length+3);
const python=arg('mr-python'),engine=arg('mr-engine'),reportPath=arg('mr-report');
const selftest=!!reportPath;
if(!python||!engine||!path.isAbsolute(python)||!path.isAbsolute(engine))throw Error('Use o launcher oficial.');
const origin='marcial-bridge://lab/index.html';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'mr05c-profile-'));
app.setName('MarcialReader — POC-05C');
app.setPath('userData',profile);app.setPath('sessionData',profile);
protocol.registerSchemesAsPrivileged([{scheme:'marcial-bridge',privileges:{standard:true,secure:true,supportFetchAPI:true}}]);
const broker=createBroker({python,engine,worker:path.join(__dirname,'worker.py'),tempRoot:profile});
let win,lastPdf=null,saving=false;
const allowed=e=>win&&!win.isDestroyed()&&e.sender===win.webContents&&e.senderFrame===win.webContents.mainFrame&&e.senderFrame.url===origin;
const deny=()=>({ok:false,error:'Origem não autorizada.'});
const files={'/index.html':['index.html','text/html; charset=utf-8'],'/ui.css':['ui.css','text/css; charset=utf-8'],'/ui.js':['ui.js','text/javascript; charset=utf-8']};
app.whenReady().then(async()=>{
 protocol.handle('marcial-bridge',async request=>{
  const u=new URL(request.url);const item=files[u.pathname];
  if(u.host!=='lab'||request.method!=='GET'||!item||u.search)return new Response('Forbidden',{status:403});
  return new Response(await fsp.readFile(path.join(__dirname,'ui',item[0])),{headers:{'Content-Type':item[1],'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"}});
 });
 session.defaultSession.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(_d,cb)=>cb({cancel:true}));
 session.defaultSession.setPermissionRequestHandler((_w,_p,cb)=>cb(false));
 session.defaultSession.setPermissionCheckHandler(()=>false);
 win=new BrowserWindow({width:1180,height:800,minWidth:780,minHeight:560,show:!selftest,autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true,webviewTag:false}});
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 win.webContents.on('will-navigate',e=>e.preventDefault());win.webContents.on('will-attach-webview',e=>e.preventDefault());
 win.on('closed',()=>{broker.cancel();lastPdf=null;});
 ipcMain.handle('bridge:run',async(e,req)=>{
  if(!allowed(e))return deny();
  if(saving||broker.busy())return {ok:false,error:'Operação em andamento.'};
  lastPdf=null;
  const result=await broker.run(req);
  if(!result.ok)return result;
  const {pdf,...publicResult}=result;lastPdf=pdf;return publicResult;
 });
 ipcMain.handle('bridge:cancel',e=>allowed(e)?{ok:broker.cancel()}:deny());
 ipcMain.handle('bridge:save',async e=>{
  if(!allowed(e))return deny();
  if(!lastPdf||saving||broker.busy())return {ok:false,error:'Nenhum resultado disponível.'};
  saving=true;
  try{
   const result=await dialog.showSaveDialog(win,{title:'Salvar cópia editada',defaultPath:'MarcialReader_editado.pdf',filters:[{name:'PDF',extensions:['pdf']}]});
   if(result.canceled||!result.filePath)return {ok:false,error:'Salvamento cancelado.'};
   await saveExclusive(result.filePath,lastPdf);return {ok:true};
  }catch{return {ok:false,error:'Não foi possível gravar. Escolha um arquivo novo.'};}
  finally{saving=false;}
 });
 await win.loadURL(origin);
 if(selftest)await runTests();
}).catch(err=>{console.error(err);app.exit(1);});
app.on('before-quit',()=>broker.cancel());
app.on('window-all-closed',()=>app.quit());
app.on('quit',()=>{try{fs.rmSync(profile,{recursive:true,force:true});}catch{}});
async function runTests(){
 const report={version:'POC-05C-1',electron:process.versions.electron,chromium:process.versions.chrome,checks:[],approved:false};
 const run=code=>win.webContents.executeJavaScript(code);
 const check=async(id,fn)=>{try{await fn();report.checks.push({id,status:'PASS'});}catch(e){report.checks.push({id,status:'FAIL',detail:String(e.message).slice(0,250)});}};
 try{
  await check('renderer_isolado',async()=>{assert.equal(await run("typeof require==='undefined'&&typeof process==='undefined'&&Object.keys(marcialBridge).sort().join(',')==='cancel,run,save'"),true);assert.equal(win.webContents.getLastWebPreferences().sandbox,true);});
  await check('rede_bloqueada',async()=>{
   let hits=0;const server=http.createServer((_req,res)=>{hits++;res.end('MR-05C');});
   await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
   const url='http://127.0.0.1:'+server.address().port+'/';
   try{
    const control=await new Promise((resolve,reject)=>{const req=http.get(url,res=>{res.resume();res.on('end',()=>resolve(res.statusCode));});req.on('error',reject);req.setTimeout(3000,()=>req.destroy(Error('timeout')));});
    assert.equal(control,200);assert.equal(hits,1);
    assert.equal(await run('fetch('+JSON.stringify(url)+').then(()=>false,()=>true)'),true);
    await assert.rejects(win.webContents.session.fetch(url));
    assert.equal(hits,1);
   }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
  });
  await check('rejeita_campo_path',async()=>assert.equal((await run("marcialBridge.run({v:1,op:'abrir_texto',path:'fixture.pdf'})")).ok,false));
  await check('rejeita_protocolo',async()=>assert.equal((await run("marcialBridge.run({v:2,op:'abrir_texto'})")).ok,false));
  for(const op of ['abrir_texto','abrir_imagem','substituir_texto','formatar','inserir','substituir','mover','excluir']){
   await check(op,async()=>{
    const req={v:1,op,...(op==='substituir_texto'?{text:'Status: APROVADO'}:{})};
    const r=await run('marcialBridge.run('+JSON.stringify(req)+')');
    assert.equal(r.ok,true,r.error);assert.equal(r.pages.length,2);assert.equal(r.pdf,undefined);assert.match(r.sha256,/^[a-f0-9]{64}$/);
   });
  }
  await check('salvar_exclusivo',async()=>{
   assert.ok(lastPdf);const dest=path.join(profile,'teste.pdf');
   const oldDialog=dialog.showSaveDialog;
   try{
    dialog.showSaveDialog=async()=>({canceled:false,filePath:dest});
    assert.equal((await run('marcialBridge.save()')).ok,true);
    assert.equal((await run('marcialBridge.save()')).ok,false);
    assert.deepEqual(await fsp.readFile(dest),lastPdf);
   }finally{dialog.showSaveDialog=oldDialog;}
  });
  await check('outro_renderer_negado',async()=>{
   const foreign=new BrowserWindow({show:false,webPreferences:{preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false}});
   try{await foreign.loadURL(origin);assert.equal((await foreign.webContents.executeJavaScript("marcialBridge.run({v:1,op:'abrir_texto'})")).ok,false);}
   finally{foreign.destroy();}
  });
  await check('cancelar_e_retomar',async()=>{
   const r=await run("Promise.all([marcialBridge.run({v:1,op:'abrir_texto'}),marcialBridge.cancel()])");
   assert.equal(r[0].ok,false);assert.equal(r[1].ok,true);
   assert.equal((await run("marcialBridge.run({v:1,op:'abrir_texto'})")).ok,true);
  });
  await check('sem_resultado_apos_abrir',async()=>assert.equal((await run('marcialBridge.save()')).ok,false));
  await check('interface_previa_navegacao_tema',async()=>{
   await run("document.querySelector('[data-op=abrir_texto]').click()");
   const stop=Date.now()+20000;
   while(Date.now()<stop){
    if(await run("!document.getElementById('image').hidden && document.getElementById('image').naturalWidth>0 && document.getElementById('position').textContent==='1/2'"))break;
    await new Promise(r=>setTimeout(r,100));
   }
   assert.equal(await run("document.getElementById('image').naturalWidth>0 && document.getElementById('position').textContent==='1/2'"),true);
   await run("document.getElementById('next').click();document.getElementById('theme').click()");
   assert.equal(await run("document.getElementById('position').textContent==='2/2' && document.documentElement.dataset.theme==='dark'"),true);
  });
 }finally{
  report.approved=report.checks.length===17&&report.checks.every(x=>x.status==='PASS');
  fs.writeFileSync(reportPath,JSON.stringify(report,null,2),'utf8');app.exit(report.approved?0:1);
 }
}
