'use strict';
const {join}=require('node:path'),{createHash}=require('node:crypto'),fs=require('node:fs'),os=require('node:os'),assert=require('node:assert/strict');
const {metricRow,memorySummary,median,percentile95,threshold,round}=require('./quality-model.cjs');
const sleep=ms=>new Promise(ok=>setTimeout(ok,ms));
function digest(p){return createHash('sha256').update(fs.readFileSync(p)).digest('hex');}
async function runQuality({app,win,store,dialog,startTime,quick,startupOnly,requestedAssets}){
 const root=join(__dirname,'../..'),bench=join(root,'resources/quality'),fixtures=join(root,'resources/fixtures');
 const pdfs=[100,500,1000].map(n=>join(bench,'benchmark_'+n+'.pdf'));
 const files=[...pdfs,join(fixtures,'MarcialReader_teste_epub2.epub'),join(bench,'benchmark_livro.epub')];
 const report={version:'F1-05B',date:new Date().toISOString(),quick,startupOnly,complete:false,platform:process.platform,arch:process.arch,osRelease:os.release(),processor:os.cpus()[0]?.model??null,logicalCpus:os.cpus().length,ramMiB:round(os.totalmem()/1048576),runtime:{electron:process.versions.electron,node:process.versions.node,chromium:process.versions.chrome,sqlite:store.version()},method:{startup:'From first main-module timestamp to React shell ready; excludes distributor/OS process launch.',opening:'From scripted click through native service with simulated chooser to canvas and selectable text ready; warm process/file cache uncontrolled.',memory:'Three samples per stage; aggregate Electron working set and private bytes if supplied, may double-count shared pages. Samples are not absolute peaks.',cycles:quick?1:5,openingCount:quick?4:20,settleSeconds:quick?1:5,finalRestSeconds:quick?2:30},fixtures:files.map(p=>({name:p.split(/[\\/]/).pop(),bytes:fs.statSync(p).size,sha256:digest(p)})),memory:[],openings:[],cycles:[],checks:[],error:null};
 const run=code=>win.webContents.executeJavaScript(code);
 async function expect(code,expected,ms=30000){
  const end=Date.now()+ms;while(Date.now()<end){if(await run(code)===expected)return;await sleep(25);}
  throw Error('Tempo limite: '+code.slice(0,100));
 }
 const present=id=>"!!document.querySelector('[data-testid="+id+"]')";
 const click=id=>run("document.querySelector('[data-testid="+id+"]')?.click()");
 const count="document.querySelectorAll('.tab-pair').length";
 const active="document.querySelector('.tab-pair.active .tab')?.textContent";
 const readyPdf="document.querySelector('[data-testid=pdf-paper]')?.dataset.ready==='true' && !!document.querySelector('[data-testid=pdf-text]')?.textContent";
 const readyEpub="!!document.querySelector('[data-testid=epub-content]')?.textContent";
 const base=p=>p.split(/[\\/]/).pop();
 const progress=(stage)=>console.log('QUALIDADE '+stage);
 async function memory(stage){
  const samples=[];for(let i=0;i<3;i++){const metrics=app.getAppMetrics(); const snapshot=metricRow(metrics); samples.push({...snapshot,byType:metrics.map(r=>({type:r.type,...metricRow([r])}))});if(i<2)await sleep(quick?100:1000);}
  const row={stage,samples,median:memorySummary(samples)};report.memory.push(row);progress(stage+' '+JSON.stringify(row.median));return row;
 }
 async function closeAll(){
  await run("Array.from(document.querySelectorAll('.close-tab')).forEach(e=>e.click())");
  await expect(count,0);await expect(present('quick-open'),true);await expect("document.querySelector('[data-testid=quick-open]').disabled",false);await sleep(quick?150:350);
 }
 async function open(paths){
  dialog.showOpenDialog=async()=>({canceled:false,filePaths:paths});
  const start=performance.now();
  await click('quick-open');await expect(count,paths.length,60000);
  const last=paths.at(-1);await expect(active,base(last));await expect(last.endsWith('.pdf')?readyPdf:readyEpub,true,60000);
  // Wait for completion of the opening batch, including async state persistence.
  await expect("!document.querySelector('[role=status].open-notice')",true);
  return round(performance.now()-start);
 }
 async function select(p){
  await run("Array.from(document.querySelectorAll('.tab-pair .tab')).find(e=>e.textContent==="+JSON.stringify(base(p))+")?.click()");
  await expect(active,base(p));await expect(p.endsWith('.pdf')?readyPdf:readyEpub,true);
 }
 const original=dialog.showOpenDialog;
 try{
  await expect(present('shell'),true);report.startupMs=round(performance.now()-startTime);progress('startup '+report.startupMs+' ms');
  const loadedInitially=[...requestedAssets].filter(n=>/assets\/(?:pdf-module-|epub-module-|pdf\.worker)/.test(n));
  report.checks.push({id:'lazy_engines_startup',pass:loadedInitially.length===0});
  if(startupOnly){report.complete=report.checks.every(c=>c.pass);return report;}
  // Warm-process runs, interleaved corpus sizes, first-page text and actual UI, not only parsing.
  await sleep(quick?250:3000);await memory('empty');
  for(let i=0;i<(quick?4:20);i++){
   const p=pdfs[i%pdfs.length];const ms=await open([p]);
   const expected=Number(base(p).match(/\d+/)[0]);assert.equal(await run("Number(document.querySelector('[data-testid=pdf-pagination]').textContent.split('/')[1])"),expected);
   report.openings.push({trial:i+1,kind:'pdf',fixture:base(p),pages:expected,ms});
   if(i===0)await memory('one_pdf');
   await closeAll();progress('abertura '+(i+1)+' '+ms+' ms');
  }
  const epub=files.at(-1);const ms=await open([epub]);report.openings.push({kind:'epub',fixture:base(epub),ms});await memory('one_epub');await closeAll();
  for(let cycle=1;cycle<=(quick?1:5);cycle++){
   const batchMs=await open(files);await expect(count,5);
   const visited=[];
   for(const p of files){
    await select(p);
    if(p.endsWith('.pdf')){
     const n=Number(base(p).match(/\d+/)[0]);
     // Check last page by entering the actual page input, not merely the count.
     await run("(()=>{const e=document.querySelector('[data-testid=pdf-page]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,"+JSON.stringify(String(n))+");e.dispatchEvent(new Event('input',{bubbles:true}));})()");
     await run("document.querySelector('[data-testid=pdf-page]').form.requestSubmit()");
     await expect("document.querySelector('[data-testid=pdf-page]').value",String(n));
     await expect("document.querySelector('[data-testid=pdf-text]')?.textContent?.includes('MARCADOR FINAL DE TESTE')",true);
     await click('pdf-prev');await expect("document.querySelector('[data-testid=pdf-page]').value",String(n-1));await expect(readyPdf,true);
    }else{await click('epub-next');await expect(readyEpub,true);}
    visited.push(base(p));
   }
   await select(pdfs[0]);await memory('cycle_'+cycle+'_five_open');await closeAll();
   await sleep(quick?1000:5000);await memory('cycle_'+cycle+'_closed');
   report.cycles.push({cycle,batchMs,visited,closed:true});
  }
  await sleep(quick?2000:30000);await memory('final_rest');
  report.checks.push({id:'lazy_engines_opened',pass:['pdf-module-','epub-module-','pdf.worker'].every(name=>[...requestedAssets].some(n=>n.startsWith('assets/'+name)))},{id:'sqlite_integrity',pass:store.integrity()},{id:'originals_unchanged',pass:files.every((p,i)=>digest(p)===report.fixtures[i].sha256)},{id:'five_tabs_repeated',pass:report.cycles.length===(quick?1:5)});
  report.complete=report.checks.every(c=>c.pass);
 }catch(e){report.error=String(e.message).slice(0,240);}
 finally{dialog.showOpenDialog=original;}
 const pdfTimes=report.openings.filter(r=>r.kind==='pdf').map(r=>r.ms);
 const get=stage=>report.memory.find(r=>r.stage===stage)?.median.workingSetMiB??null;
 const five=report.memory.filter(r=>r.stage.endsWith('_five_open')).map(x=>x.median.workingSetMiB);
 const closed=report.memory.filter(r=>r.stage.endsWith('_closed')).map(x=>x.median.workingSetMiB);
 report.summary={pdfMedianMs:median(pdfTimes),pdfP95Ms:percentile95(pdfTimes),pdfCount:pdfTimes.length,emptyMiB:get('empty'),onePdfMiB:get('one_pdf'),fiveTabsMedianMiB:median(five),closedMedianMiB:median(closed),finalRestMiB:get('final_rest'),targets:{startup:threshold(report.startupMs??null,5000),pdfP95:threshold(pdfTimes.length===20?percentile95(pdfTimes):null,3000),empty:threshold(get('empty'),250),onePdf:threshold(get('one_pdf'),500),fiveTabs:threshold(median(five),1000)},note:'Indicative synthetic baseline, not a product acceptance verdict. No cold-cache or full representative corpus.'};
 return report;
}
module.exports={runQuality};
