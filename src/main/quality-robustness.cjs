'use strict';
const assert=require('node:assert/strict'),{join}=require('node:path'),{createHash}=require('node:crypto'),fs=require('node:fs');
const {metricRow,round,median,percentile95,memoryDelta}=require('./quality-model.cjs');
const pause=ms=>new Promise(ok=>setTimeout(ok,ms));
async function runRobustnessChecks({app,win,run,check,expect,click,dialog,pdfService,advClose,startupReadyMs}){
 const root=join(__dirname,'../..'),q=join(root,'resources/quality'),f=join(root,'resources/fixtures');
 const large=[100,500,1000].map(n=>join(q,'benchmark_'+n+'.pdf'));
 const fixtureA=join(f,'estudo_A.pdf'),epub2=join(f,'MarcialReader_teste_epub2.epub'),epub3=join(f,'MarcialReader_teste_epub3.epub'),invalid=join(f,'invalido.epub');
 const fixtures=[...large,fixtureA,epub2,epub3,invalid];
 const hash=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');
 const originals=fixtures.map(hash),previousDialog=dialog.showOpenDialog;
 const report={stage:'F9-03',platform:process.platform,startupReadyMs,method:'Smoke isolado; startup do primeiro módulo até shell pronto, abertura até abas e leases confirmadas (não inclui necessariamente renderização); cache não controlado; métricas agregadas Electron em MiB; não são picos nem prova de ausência de vazamento.',openings:[],cycles:[],memory:[],checks:[]};
 const count="document.querySelectorAll('.tab-pair').length",ready="document.querySelector('[data-testid=pdf-paper]')?.dataset.ready==='true'";
 const finished="!document.querySelector('.open-notice[role=status]')";
 const measure=stage=>{const m={stage,...metricRow(app.getAppMetrics()),...pdfService.resourceSnapshot()};report.memory.push(m);return m;};
 const leases=async n=>{for(let i=0;i<200;i++){if(pdfService.resourceSnapshot().openLeases===n&&!pdfService.resourceSnapshot().opening)return;await pause(25);}assert.equal(pdfService.resourceSnapshot().openLeases,n);assert.equal(pdfService.resourceSnapshot().opening,false);};
 const close=async()=>{await advClose();await leases(0);};
 const open=async(paths,n=paths.length)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:paths});const t=performance.now();await click('quick-open');await expect(finished,true,1200);await expect(count,n,1200);await expect(finished,true,1200);await leases(n);return round(performance.now()-t);};
 const select=async p=>{const n=p.split(/[\\/]/).pop();await run("Array.from(document.querySelectorAll('.tab-pair .tab')).find(e=>e.textContent==="+JSON.stringify(n)+")?.click()");await expect("document.querySelector('.tab-pair.active .tab')?.textContent",n);};
 const setPage=async n=>{await run("(()=>{const e=document.querySelector('[data-testid=pdf-page]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,"+JSON.stringify(String(n))+");e.dispatchEvent(new Event('input',{bubbles:true}));})()");await click('pdf-go-page');await expect("document.querySelector('[data-testid=pdf-paper]')?.dataset.renderPage",String(n),1200);await expect(ready,true,1200);};
 const scenario=async(id,fn)=>check(id,async()=>{try{await fn();report.checks.push({id,pass:true});}catch(e){report.checks.push({id,pass:false});throw e;}});
 try{
  await close();measure('initial');
  await scenario('f903_cancelamento_preserva_aba',async()=>{
   await open([fixtureA]);await expect(ready,true);
   let resolve;dialog.showOpenDialog=()=>new Promise(r=>{resolve=r;});
   try{
    await click('quick-open');await expect("!!document.querySelector('[data-testid=cancel-opening]')",true);
    for(let i=0;i<100&&!resolve;i++)await pause(10);
    assert.equal(typeof resolve,'function');
    await click('cancel-opening');await pause(100);resolve({canceled:false,filePaths:[...large,epub3]});
    await expect(finished,true,1200);await expect(count,1);await leases(1);
    await expect("document.querySelector('.open-notice[role=alert]')?.textContent.includes('cancelada')",true);
   }finally{if(resolve)resolve({canceled:true,filePaths:[]});}
   await close();
  });
  await scenario('f903_falha_individual_e_nova_abertura',async()=>{
   await open([invalid,fixtureA],1);await expect(ready,true);await expect("document.querySelector('.open-notice[role=alert]')?.textContent.includes('invalido.epub')",true);await close();
   await open([epub3]);await expect("!!document.querySelector('[data-testid=epub-content]')?.textContent",true,1200);await close();
  });
  await scenario('f903_pdf_mil_paginas',async()=>{
   const start=performance.now(),t=await open([large[2]]);await expect(ready,true,1200);report.openings.push({pages:1000,openMs:t,readyMs:round(performance.now()-start)});
   for(const n of [1,500,1000,1]){await setPage(n);assert.ok(await run("document.querySelectorAll('.pdf-continuous canvas').length<=8"));}
   measure('pdf_1000');await close();
  });
  await scenario('f903_cinco_abas_tres_ciclos',async()=>{
   for(let i=1;i<=3;i++){
    const ms=await open([...large,epub2,epub3]);await expect("!!document.querySelector('[data-testid=epub-content]')?.textContent",true,1200);
    assert.equal(await run("document.querySelector('[data-testid=quick-open]').disabled"),true);
    await select(large[1]);await expect(ready,true,1200);await setPage(500);
    await select(epub3);await expect("!!document.querySelector('[data-testid=epub-content]')?.textContent",true,1200);
    const opened=measure('cycle_'+i+'_open');await close();await pause(250);const closed=measure('cycle_'+i+'_closed');
    assert.equal(closed.leasedBytes,0);report.cycles.push({cycle:i,openMs:ms,opened,closed});
   }
  });
  await scenario('f903_busca_cancelada_e_reabertura',async()=>{
   await open([large[2]]);await expect(ready,true,1200);await click('quick-search');
   await expect("!!document.querySelector('[data-testid=search-query]')",true);
   await run("(()=>{const e=document.querySelector('[data-testid=search-query]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'pagina');e.dispatchEvent(new Event('input',{bubbles:true}));})()");
   await click('search-submit');await expect("!!document.querySelector('[data-testid=search-cancel]')",true);await click('search-cancel');
   await expect("document.querySelector('[data-testid=search-status]')?.textContent.includes('interrompida')",true);
   await close();await open([fixtureA]);await expect(ready,true);await close();
  });
  await scenario('f903_originais_e_recursos_liberados',async()=>{
   await close();await pause(500);assert.deepEqual(fixtures.map(hash),originals);const final=measure('final');
   assert.equal(final.leasedBytes,0);assert.equal(final.openLeases,0);
   report.originalsUnchanged=true;
  });
 }finally{dialog.showOpenDialog=previousDialog;await close();report.complete=report.checks.length===6&&report.checks.every(c=>c.pass);report.openMedianMs=median(report.cycles.map(c=>c.openMs));report.openP95Ms=percentile95(report.cycles.map(c=>c.openMs));report.workingSetDeltaMiB=memoryDelta(report.memory.at(-1)?.workingSetMiB,report.memory[0]?.workingSetMiB);console.log('F9_03_METRICS '+JSON.stringify(report));}
}
module.exports={runRobustnessChecks};
