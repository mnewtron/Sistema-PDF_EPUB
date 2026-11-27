'use strict';
// PoC-05B.2 / SEC-002: executável apenas para testes, carrega o main real.
// O seletor nativo é substituído por respostas determinísticas de fixtures.
// Nenhuma alteração de segurança, preload, IPC ou protocolo do leitor.
const {app,BrowserWindow,dialog,session}=require('electron');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const arg=(name)=>process.argv.find(a=>a.startsWith('--'+name+'='))?.slice(name.length+3);
const reader=arg('mr-reader'), out=arg('mr-report'), fixtures=arg('mr-fixtures');
if(!['pdf','epub'].includes(reader)||!out||!fixtures)throw Error('Execute pelo coletor Python.');
const root=path.resolve(__dirname,'../f0-05-'+reader);
const origin=reader==='pdf'?'marcial://reader':'marcial-epub://reader';
const profile=path.join(fixtures,'perfil-'+reader);
fs.mkdirSync(profile,{recursive:true});
app.setPath('userData',profile);
app.setPath('sessionData',profile);
delete process.env.MR018_DIAGNOSTICO;
delete process.env.MR018_DETALHES;
const report={reader,utc:new Date().toISOString(),electron:process.versions.electron,chrome:process.versions.chrome,completed:false,checks:[]};
const save=()=>fs.writeFileSync(out,JSON.stringify(report,null,2),'utf8');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function deadline(p,ms=20000){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Tempo excedido')),ms)})]).finally(()=>clearTimeout(timer));}
async function until(fn,ms=20000){const end=Date.now()+ms;let last;while(Date.now()<end){try{last=await fn();if(last)return last;}catch{}await sleep(100);}throw Error('Condição não observada no prazo.');}
async function check(id,fn,ms=30000){try{const detail=await deadline(Promise.resolve().then(fn),ms);report.checks.push({id,status:'PASS',...(detail?{detail}:{})});}catch(e){report.checks.push({id,status:'FAIL',detail:String(e?.message||e).slice(0,500)});}save();}
let pick=[],dialogCalls=0;
dialog.showOpenDialog=async()=>{dialogCalls++;return {canceled:pick.length===0,filePaths:pick.slice()};};
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
require(path.join(root,'electron/main.cjs'));
app.whenReady().then(async()=>{
 let server, foreign;
 try{
  const win=await until(()=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL()===origin+'/index.html'));
  const wc=win.webContents;
  const run=code=>wc.executeJavaScript(code);
  const warnings=[];
  report.diagnostics={console:warnings,epub:[]};
  const version=(name)=>{try{return JSON.parse(fs.readFileSync(path.join(root,'node_modules',name,'package.json'),'utf8')).version;}catch{return null;}};
  report.diagnostics.versions=reader==='epub'?{epubjs:version('epubjs'),yauzl:version('yauzl'),xmldom:version('@xmldom/xmldom')}:{pdfjs:version('pdfjs-dist')};
  for(const [label,file] of [['main_tsx','src/main.tsx'],['build_index','dist/index.html'],['package_lock','package-lock.json']]){
    try{report.diagnostics[label+'_sha256']=hash(path.join(root,file));}catch{}
  }
  wc.on('console-message',(event,detail,message,line)=>{
    const data=[event,detail].find(v=>v&&typeof v==='object'&&typeof v.message==='string');
    const level=data?.level??detail;
    if(!['error','warning',2,3].includes(level)||warnings.length>=40)return;
    const msg=data?.message??message;
    warnings.push({level,message:typeof msg==='string'?msg.slice(0,600):'',line:data?.lineNumber??line});
  });
  await until(()=>run('!!document.querySelector(".app")'));
  let hits=0;
  server=http.createServer((_req,res)=>{hits++;res.end('MR-TEST');});
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const url='http://127.0.0.1:'+server.address().port+'/probe';
  const q=JSON.stringify(url);
  const invoke=(w=wc,budget=[5,150*1024*1024])=>w.executeJavaScript(reader==='pdf'?`window.marcial.openPdf(${JSON.stringify(budget[0])},${JSON.stringify(budget[1])})`:'window.marcialEpub.open()');
  const callPick=async(files,budget)=>{pick=files;return invoke(wc,budget);};
  const sample=path.join(root,'fixtures',reader==='pdf'?'MarcialReader_teste.pdf':'MarcialReader_teste_epub3.epub');
  const invalid=path.join(root,'fixtures',reader==='pdf'?'invalido.pdf':'invalido.epub');
  const wrong=path.join(fixtures,'extensao.txt');
  const big=path.join(fixtures,reader==='pdf'?'acima_limite.pdf':'acima_limite.epub');
  const before=hash(sample);
  await check('isolamento_configuracao',()=>{
   const p=wc.getLastWebPreferences();
   assert.equal(p.contextIsolation,true);assert.equal(p.sandbox,true);assert.equal(p.nodeIntegration,false);assert.equal(p.webSecurity,true);assert.equal(p.webviewTag,false);
  });
  await check('renderer_sem_node_e_api_minima',async()=>{
   const r=await run(`({process:typeof process,require:typeof require,Buffer:typeof Buffer,api:Object.keys(window.${reader==='pdf'?'marcial':'marcialEpub'}).sort()})`);
   assert.deepEqual(r,{process:'undefined',require:'undefined',Buffer:'undefined',api:[reader==='pdf'?'openPdf':'open']});
  });
  await check('csp_presente',async()=>{assert.ok(await run(`document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content.includes("default-src 'none'")`));});
  await check('controle_loopback_acessivel',async()=>{
   const start=hits;
   const response=await new Promise((resolve,reject)=>{
    const req=http.get(url,res=>{let body='';res.setEncoding('utf8');res.on('data',chunk=>body+=chunk);res.on('end',()=>resolve({status:res.statusCode,body}));res.on('error',reject);});
    req.setTimeout(3000,()=>req.destroy(Error('Controle loopback expirou')));req.on('error',reject);
   });
   assert.deepEqual(response,{status:200,body:'MR-TEST'});assert.equal(hits,start+1);
  });
  await check('rede_renderer_bloqueada',async()=>{
   const start=hits;const blocked=await run(`fetch(${q},{cache:'no-store'}).then(()=>false,()=>true)`);
   assert.equal(blocked,true);await sleep(150);assert.equal(hits,start);
  });
  await check('rede_sessao_bloqueada',async()=>{
   const start=hits;let rejected=false;try{await wc.session.fetch(url);}catch{rejected=true;}
   assert.equal(rejected,true);await sleep(150);assert.equal(hits,start);
  });
  await check('popup_bloqueado',async()=>{
   const count=BrowserWindow.getAllWindows().length,start=hits;assert.equal(await run(`window.open(${q},'_blank')===null`),true);
   await sleep(200);assert.equal(BrowserWindow.getAllWindows().length,count);assert.equal(hits,start);
  });
  await check('navegacao_externa_bloqueada',async()=>{
   const start=hits;await run(`setTimeout(()=>location.assign(${q}),0);true`);await sleep(500);assert.equal(wc.getURL(),origin+'/index.html');assert.equal(hits,start);
  });
  await check('permissao_notificacoes_negada',async()=>{
   const status=await run("navigator.permissions.query({name:'notifications'}).then(p=>p.state)");assert.equal(status,'denied');
   assert.equal(await wc.executeJavaScript('Notification.requestPermission()',true),'denied');
  });
  await check('ipc_outro_renderer_negado',async()=>{
   const count=dialogCalls;
   foreign=new BrowserWindow({show:false,webPreferences:{preload:path.join(root,'electron/preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true}});
   try{
    await foreign.loadURL('about:blank');const result=await invoke(foreign.webContents);assert.match(result.error,/Origem não autorizada/);assert.equal(dialogCalls,count);
   }finally{foreign.destroy();foreign=undefined;}
  });
  await check('cancelamento_seletor',async()=>{assert.equal(await callPick([]),null);});
  await check('extensao_invalida',async()=>{const result=await callPick([wrong]);if(reader==='pdf'){assert.equal(result.files.length,0);assert.ok(result.errors.length);}else assert.ok(result.error);});
  await check('arquivo_invalido',async()=>{const result=await callPick([invalid]);if(reader==='pdf'){assert.equal(result.files.length,0);assert.ok(result.errors.length);}else assert.ok(result.error);});
  await check('limite_tamanho',async()=>{const result=await callPick([big]);if(reader==='pdf'){assert.equal(result.files.length,0);assert.match(result.errors[0],/100 MiB/);}else assert.match(result.error,/50 MiB/);});
  await check('arquivo_valido_e_original_preservado',async()=>{
   const res=await callPick([sample]);if(reader==='pdf'){assert.equal(res.files.length,1);assert.equal(res.files[0].bytes.length,fs.statSync(sample).size);}else assert.equal(res.bytes.length,fs.statSync(sample).size);
   assert.equal(hash(sample),before);
  });
  if(reader==='pdf'){
   await check('orcamento_ipc_invalido',async()=>{const start=dialogCalls;const r=await invoke(wc,[6,150*1024*1024]);assert.match(r.error,/Limite/);assert.equal(dialogCalls,start);});
   await check('limite_agregado',async()=>{const r=await callPick([sample],[1,5]);assert.equal(r.files.length,0);assert.match(r.errors[0],/agregado/);});
   await check('limite_abas',async()=>{const r=await callPick([sample,invalid],[1,150*1024*1024]);assert.match(r.error,/Selecione até 1/);});
   await check('pdf_exibido_sem_rede',async()=>{
    pick=[sample];await run('document.querySelector(".ribbon .primary").click();true');
    await until(()=>run('!!document.querySelector(".reader canvas") && document.querySelector("footer [role=status]")?.textContent.includes("Página renderizada")'));
    assert.equal(hash(sample),before);
   });
  }else{
   await check('epub_traversal_rejeitado',async()=>{const r=await callPick([path.join(fixtures,'traversal.epub')]);assert.ok(r.error);});
   // Diagnóstico por observação da interface real; não injeta scripts no livro.
   async function snapshot(marker){
    return run(`(()=>{const host=document.querySelector('.epub-host'), button=document.querySelector('.ribbon .primary');
        return {openDisabled:button?.disabled??null,alert:document.querySelector('[role="alert"]')?.textContent?.slice(0,600)??null,
        title:document.querySelector('.workspace .tab')?.textContent??null,
        file:document.querySelector('footer > span')?.textContent??null,
        host:host?{width:host.clientWidth,height:host.clientHeight,visibility:getComputedStyle(host).visibility}:null,
        frames:Array.from(host?.querySelectorAll('iframe')??[]).slice(0,8).map(f=>{
          let d=null,accessError=false;try{d=f.contentDocument;}catch{accessError=true;}
          return {accessError,accessible:!!d,ready:d?.readyState??null,width:f.clientWidth,height:f.clientHeight,
            sandbox:f.hasAttribute('sandbox'),scripts:f.sandbox.contains('allow-scripts'),popups:f.sandbox.contains('allow-popups'),
            hasText:!!d?.body?.textContent.includes(${JSON.stringify(marker)}),
            marker:d?.documentElement?.getAttribute('data-mr-probe')??null,
            active:!!d?.querySelector('#mr-script,#mr-frame,#mr-form,[onload],[onclick],[href^="javascript:"]')};
        })};})()`);
   }
   async function observe(file,marker,id,inspectActive){
    const prior=hash(file), log={id,filename:path.basename(file),samples:[],dialogCalls:0};
    report.diagnostics.epub.push(log);const count=dialogCalls;
    // Reinicia somente a janela de teste, com perfil temporário, para isolar casos.
    await deadline(wc.loadURL(origin+'/index.html'),20000);
    await until(()=>run('!!document.querySelector(".app") && !!document.querySelector(".ribbon .primary") && !document.querySelector(".ribbon .primary").disabled'),10000);
    pick=[file];log.before=await snapshot(marker);save();
    let final;
    try{
     assert.equal(await run(`(()=>{const b=document.querySelector('.ribbon .primary');if(!b||b.disabled)return false;b.click();return true;})()`),true);
     const end=Date.now()+60000;
     while(Date.now()<end){
      final=await snapshot(marker);log.dialogCalls=dialogCalls-count;
      // Registra mudanças, sem repetir o mesmo estado a cada polling.
      const key=JSON.stringify(final);
      if(log.samples.length<25&&key!==JSON.stringify(log.samples.at(-1)?.state)){
       log.samples.push({utc:new Date().toISOString(),state:final});save();
      }
      if(final.alert&&!final.openDisabled)throw Error('Leitor exibiu erro: '+final.alert);
      const frame=final.frames.find(f=>f.hasText&&f.accessible&&f.width>0&&f.height>0);
      if(frame&&final.file===path.basename(file)&&!final.openDisabled){
       await sleep(350);final=await snapshot(marker);
       const verifiedFrame=final.frames.find(f=>f.hasText&&f.accessible&&f.width>0&&f.height>0);
       assert.ok(verifiedFrame,'Texto não permaneceu acessível.');
       assert.equal(verifiedFrame.sandbox,true);
       assert.equal(verifiedFrame.scripts,false);assert.equal(verifiedFrame.popups,false);
       if(inspectActive){assert.equal(verifiedFrame.marker,null);assert.equal(verifiedFrame.active,false);}
       assert.equal(hash(file),prior);assert.equal(dialogCalls-count,1);
       return 'Texto renderizado; sandbox confirmado'+(inspectActive?'; conteúdo ativo ausente e marcador não executado.':'.');
      }
      await sleep(250);
     }
     throw Error('Prazo excedido: ver diagnóstico de interface e quadros.');
    }finally{
     log.final=final??await snapshot(marker).catch(()=>null);log.dialogCalls=dialogCalls-count;save();
    }
   }
   await check('epub_fixture_exibida',()=>observe(sample,'Este documento foi produzido exclusivamente','fixture_exibida',false),100000);
   await check('epub_conteudo_ativo_inerte',()=>observe(path.join(fixtures,'probe.epub'),'MR SEC TESTE','probe_minimo',true),100000);
   await check('epub_conteudo_ativo_inerte_fixture_completa',()=>observe(path.join(fixtures,'probe_compat.epub'),'MR SEC TESTE','probe_completo',true),100000);
  }
  report.completed=true;save();
 }catch(e){report.fatal=String(e?.message||e).slice(0,500);save();}
 finally{foreign?.destroy();server?.close();app.exit(report.completed&&report.checks.every(c=>c.status==='PASS')?0:1);}
}).catch(e=>{report.fatal=String(e?.message||e);save();app.exit(1);});
