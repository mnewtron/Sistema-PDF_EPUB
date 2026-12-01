'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {metricRow,median,percentile95,memoryDelta,threshold}=require('./quality-model.cjs');
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function runPerformanceChecks({app,run,check,expect,click,advOpen,advClose,pdfService}){
 const file=path.join(__dirname,'../../resources/quality/benchmark_100.pdf');
 const large=path.join(__dirname,'../../resources/quality/benchmark_1000.pdf');
 const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'),before=[file,large].map(hash);
 const report={stage:'F10-03',platform:process.platform,method:'Pesquisa lexical em PDF sintetico; fria = nova instancia; repetida = mesma instancia. Tempos da pesquisa, nao do carregamento. Memoria agregada Electron em MiB, amostras pontuais, nao picos. Metas de RAM indicativas, nao equivalem ao benchmark integral F9-06.',searches:[],memory:[],checks:[]};
 const t=id=>"document.querySelector('[data-testid="+id+"]')";
 const ready=t('pdf-paper')+"?.dataset.ready==='true'";
 const measure=stage=>{const row={stage,...metricRow(app.getAppMetrics()),...pdfService.resourceSnapshot()};report.memory.push(row);return row;};
 const close=async()=>{await advClose();for(let i=0;i<200&&pdfService.resourceSnapshot().openLeases;i++)await pause(25);assert.equal(pdfService.resourceSnapshot().openLeases,0);assert.equal(pdfService.resourceSnapshot().leasedBytes,0);};
 const scenario=async(id,fn)=>check(id,async()=>{try{await fn();report.checks.push({id,pass:true});}catch(e){report.checks.push({id,pass:false});throw e;}});
 const fill=async(id,value)=>run("(()=>{const e="+t(id)+";Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,"+JSON.stringify(value)+");e.dispatchEvent(new Event('input',{bubbles:true}));})()");
 const search=async(label)=>{
  await click('search-submit');
  await expect(t('search-status')+"?.textContent.startsWith('100 ocorrência(s) · 100 página(s) com resultados · 100 examinada(s)')",true,1800);
  await expect("!"+t('search-cancel'),true,1800);
  const row=await run("(()=>{const d="+t('search-status')+".dataset;return {hits:+d.cacheHits,reads:+d.textReads,pages:+d.cachePages,chars:+d.cacheChars,ms:+d.searchMs,results:Array.from(document.querySelectorAll('.search-results button')).map(x=>x.textContent)};})()");
  assert.ok(row.pages<=1024&&row.chars<=1000000);assert.equal(row.results.length,100);report.searches.push({label,...row,results:undefined});return row;
 };
 const start=async()=>{await advOpen([file]);await expect(ready,true,1200);
  if(!await run("!!"+t('search-query')))await click('quick-search');
  await expect("!!"+t('search-query'),true);await fill('search-query','MarcialReader');};
 try{
  await close();measure('initial');
  let first;
  await scenario('f1003_busca_fria',async()=>{await start();measure('one_pdf');first=await search('cold');assert.equal(first.reads,100);assert.equal(first.hits,0);measure('cold_complete');});
  await scenario('f1003_busca_repetida',async()=>{
   assert.ok(first);for(let i=1;i<=3;i++){const row=await search('warm_'+i);assert.equal(row.hits,100);assert.equal(row.reads,0);assert.deepEqual(row.results,first.results);}measure('warm_complete');
  });
  await scenario('f1003_reabertura_sem_cache',async()=>{await close();await start();const row=await search('reopened');assert.equal(row.reads,100);assert.equal(row.hits,0);await close();});
  await scenario('f1003_mil_paginas_limites_e_integridade',async()=>{
   await advOpen([large]);await expect(ready,true,1200);
   for(const n of [1,250,500,750,1000,1]){
    await fill('pdf-page',String(n));await click('pdf-go-page');await expect(t('pdf-paper')+"?.dataset.renderPage",String(n),1200);await expect(ready,true,1200);
    const canvases=await run("Array.from(document.querySelectorAll('.pdf-paper canvas')).map(c=>c.width*c.height)");
    assert.ok(canvases.length>=1&&canvases.length<=8);assert.ok(canvases.reduce((n,x)=>n+x,0)<=16000000);
   }
   measure('pdf_1000');await close();await pause(1000);assert.deepEqual([file,large].map(hash),before);report.originalsUnchanged=true;measure('final');
  });
 }finally{
  try{await close();}finally{
   report.complete=report.checks.length===4&&report.checks.every(c=>c.pass);
   const cold=report.searches.filter(x=>x.label==='cold'||x.label==='reopened').map(x=>x.ms),warm=report.searches.filter(x=>x.label.startsWith('warm_')).map(x=>x.ms);
   report.coldMedianMs=median(cold);report.warmMedianMs=median(warm);report.warmP95Ms=percentile95(warm);
   report.workingSetDeltaMiB=memoryDelta(report.memory.find(x=>x.stage==='final')?.workingSetMiB,report.memory[0]?.workingSetMiB);
   report.indicativeTargets={empty:threshold(report.memory[0]?.workingSetMiB??null,250),onePdf:threshold(report.memory.find(x=>x.stage==='one_pdf')?.workingSetMiB??null,500)};
   console.log('F10_03_METRICS '+JSON.stringify(report));
  }
 }
}
module.exports={runPerformanceChecks};
