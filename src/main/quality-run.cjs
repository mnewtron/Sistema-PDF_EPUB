'use strict';
const {join}=require('node:path'),{createHash}=require('node:crypto'),fs=require('node:fs'),os=require('node:os'),assert=require('node:assert/strict');
const {metricRow,memorySummary,median,percentile95,threshold,round,completeMedian,memoryDelta,baselineCycleValues}=require('./quality-model.cjs');
const sleep=ms=>new Promise(ok=>setTimeout(ok,ms));
function digest(p){return createHash('sha256').update(fs.readFileSync(p)).digest('hex');}
async function runQuality({app,win,store,dialog,startTime,quick,startupOnly,requestedAssets,tempProfile,editorLab,structureLab,epubEditor}){
 const root=join(__dirname,'../..'),bench=join(root,'resources/quality'),fixtures=join(root,'resources/fixtures');
 const pdfs=[100,500,1000].map(n=>join(bench,'benchmark_'+n+'.pdf'));
 const files=[...pdfs,join(fixtures,'MarcialReader_teste_epub2.epub'),join(bench,'benchmark_livro.epub')];
 const extra=[join(fixtures,'estudo_rotacao.pdf'),join(fixtures,'MarcialReader_teste_epub3.epub')];
 const compatFiles=[pdfs[0],pdfs[1],extra[0],files[3],extra[1]];
 const phase4Files=['imagem_teste_a.jpg','imagem_teste_b.png','estudo_organizador.pdf','estudo_recorte_otimizacao.pdf','estudo_compactacao_scan.pdf'].map(n=>join(fixtures,n));
 const phase5Names=['editor_lab_texto.pdf','editor_lab_images/MarcialReader_imagens_teste.pdf','editor_lab_images/imagem_azul.jpg','editor_lab_images/imagem_verde.jpg','editor_lab_structure.pdf','comparacao_A.pdf','comparacao_B.pdf','editor_lab_epub.epub'];
 const phase5Files=phase5Names.map(n=>join(fixtures,n));
 const phase6Report=require('./quality-phase6-report.cjs');
 const phase7Report=require('./quality-phase7-report.cjs');
 const phase8Report=require('./quality-phase8-report.cjs');
 const report={version:'F8-06',date:new Date().toISOString(),quick,startupOnly,complete:false,platform:process.platform,arch:process.arch,osRelease:os.release(),processor:os.cpus()[0]?.model??null,logicalCpus:os.cpus().length,ramMiB:round(os.totalmem()/1048576),runtime:{electron:process.versions.electron,node:process.versions.node,chromium:process.versions.chrome,sqlite:store.version()},method:{startup:'From first main-module timestamp to React shell ready; excludes distributor/OS process launch.',opening:'From scripted click through native service with simulated chooser to canvas and selectable text ready; warm process/file cache uncontrolled.',memory:'Three samples per stage; aggregate Electron working set and private bytes if supplied, may double-count shared pages. Samples are not absolute peaks.',cycles:quick?1:5,openingCount:quick?4:20,settleSeconds:quick?1:5,finalRestSeconds:quick?2:30},fixtures:files.map(p=>({name:p.split(/[\\/]/).pop(),bytes:fs.statSync(p).size,sha256:digest(p)})),compatibilityFixtures:compatFiles.map(p=>({name:p.split(/[\\/]/).pop(),bytes:fs.statSync(p).size,sha256:digest(p)})),study:{steps:[],complete:false},phase4:{steps:[],complete:false,fixtures:phase4Files.map(p=>({name:p.split(/[\\/]/).pop(),bytes:fs.statSync(p).size,sha256:digest(p)}))},phase5:{steps:[],complete:false,fixtures:phase5Files.map((p,i)=>({name:phase5Names[i],bytes:fs.statSync(p).size,sha256:digest(p)})),outputs:[]},phase6:{steps:[],complete:false,fixtures:phase6Report.fixtureSnapshot(fixtures),outputs:[],ocrRuntime:null,ocrSamples:[],pdfa:null,originalsUnchanged:false},phase7:{steps:[],complete:false,fixtures:phase7Report.fixtureSnapshot(fixtures),outputs:[],pipelines:[],originalsUnchanged:false},phase8:{steps:[],complete:false,fixtures:phase8Report.fixtureSnapshot(fixtures),outputs:[],outputsVerified:false,originalsUnchanged:false,inferences:[],timing:null},memory:[],openings:[],cycles:[],checks:[],error:null};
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
 const readyCanvas="document.querySelector('[data-testid=pdf-paper]')?.dataset.ready==='true'";
 async function open(paths,scan=false){
  dialog.showOpenDialog=async()=>({canceled:false,filePaths:paths});
  const start=performance.now();
  await click('quick-open');await expect(count,paths.length,60000);
  const last=paths.at(-1);await expect(active,base(last));await expect(last.endsWith('.pdf')?(scan?readyCanvas:readyPdf):readyEpub,true,60000);
  // Wait for completion of the opening batch, including async state persistence.
  await expect("!document.querySelector('[role=status].open-notice')",true);
  return round(performance.now()-start);
 }
 async function select(p,scan=false){
  await run("Array.from(document.querySelectorAll('.tab-pair .tab')).find(e=>e.textContent==="+JSON.stringify(base(p))+")?.click()");
  await expect(active,base(p));await expect(scan?"document.querySelector('[data-testid=pdf-paper]')?.dataset.ready==='true'":p.endsWith('.pdf')?readyPdf:readyEpub,true);
 }
 const original=dialog.showOpenDialog,originalSave=dialog.showSaveDialog;
 async function selectValue(id,value){
  await run("(()=>{const e=document.querySelector('[data-testid="+id+"]');e.value="+JSON.stringify(value)+";e.dispatchEvent(new Event('change',{bubbles:true}));})()");
  await expect("document.querySelector('[data-testid="+id+"]')?.value",value);
 }
 async function inputValue(id,value){
  await run("(()=>{const e=document.querySelector('[data-testid="+id+"]');const proto=e instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(e,"+JSON.stringify(value)+");e.dispatchEvent(new Event('input',{bubbles:true}));})()");
 }
 async function page(n){await inputValue('pdf-page',String(n));await run("document.querySelector('[data-testid=pdf-page]').form.requestSubmit()");await expect("document.querySelector('[data-testid=pdf-paper]')?.dataset.renderPage",String(n));await expect("document.querySelector('[data-testid=pdf-paper]')?.dataset.ready",'true');}
 async function studyStep(id,fn){
  const start=performance.now();
  try{const details=await fn();report.study.steps.push({id,pass:true,ms:round(performance.now()-start),...(details??{})});progress('estudo '+id+' OK');}
  catch(e){report.study.steps.push({id,pass:false,ms:round(performance.now()-start),error:String(e.message).slice(0,200)});throw e;}
 }
 async function study(){
  // Extra workload follows baseline final rest, so SAD measures remain comparable.
  await studyStep('mixed_compatibility',async()=>{
   await open(compatFiles);await expect(count,5);
   for(const p of compatFiles){
    await select(p,p===extra[0]);
    if(p===extra[0]){
     await expect("document.querySelector('[data-testid=pdf-status]')?.textContent.includes('Sem texto extraível')",true);
     await click('pdf-rotate-right');await expect("document.querySelector('[data-testid=pdf-paper]')?.dataset.viewRotation",'90');
     await expect("document.querySelector('[data-testid=pdf-paper]')?.dataset.ready",'true');await click('pdf-rotate-reset');
    }else if(p.endsWith('.epub')){
     const section=await run("document.querySelector('[data-testid=epub-section]')?.textContent");
     const before=await run("document.querySelector('[data-testid=epub-global]')?.textContent");
     await click('epub-next');await expect("document.querySelector('[data-testid=epub-section]')?.textContent!=="+JSON.stringify(section)+"||document.querySelector('[data-testid=epub-global]')?.textContent!=="+JSON.stringify(before),true);
    }
   }
   return {documents:compatFiles.map(base),scannedPdf:true,epub2:true,epub3:true};
  });
  await memory('study_five_open');
  await studyStep('search_600_text_pages_plus_scan',async()=>{
   await select(pdfs[1]);await selectValue('pdf-layout','single');await click('pdf-actual-size');await select(pdfs[0]);await selectValue('pdf-layout','single');await click('pdf-actual-size');await click('quick-search');await expect(present('search-panel'),true);
   await inputValue('search-query','MARCADOR FINAL DE TESTE');const t=performance.now();await click('search-submit');
   await expect("document.querySelector('[data-testid=search-status]')?.textContent.startsWith('2 ocorrência(s)')",true,45000);
   const status=await run("document.querySelector('[data-testid=search-status]').textContent");
   assert.match(status,/602 examinada/);assert.ok(!/parciais|não puderam/.test(status),status);
   await click('search-hit-0');await expect(active,base(pdfs[0]));await expect("document.querySelector('[data-testid=pdf-paper]')?.dataset.renderPage",'100');await expect("!!document.querySelector('.pdf-search-marker.active')",true);
   await click('search-next');await expect(active,base(pdfs[1]));await expect("document.querySelector('[data-testid=pdf-paper]')?.dataset.renderPage",'500');await expect("!!document.querySelector('.pdf-search-marker.active')",true);
   await click('quick-search');await expect(present('search-panel'),false);
   return {searchAndNavigationMs:round(performance.now()-t),occurrences:2,pagesExamined:602};
  });
  await studyStep('layout_and_annotations',async()=>{
   await select(pdfs[0]);await page(1);await selectValue('pdf-layout','spread');
   await expect("document.querySelector('.pdf-paper[data-page=\"2\"]')?.dataset.ready",'true');
   await selectValue('pdf-layout','continuous');await page(50);
   await selectValue('pdf-layout','single');await page(1);
   const selected=await run("(()=>{const e=Array.from(document.querySelectorAll('[data-testid=pdf-text] span')).find(s=>s.textContent.trim().length>5);const r=document.createRange();r.selectNodeContents(e);getSelection().removeAllRanges();getSelection().addRange(r);return getSelection().toString();})()");
   assert.ok(selected.length>5);await click('study-highlight');await expect("document.querySelector('[data-testid=study-toggle]')?.textContent",'Marcações (1)');await click('study-select');
   await click('study-freetext');await expect(present('study-draw-surface'),true);
   await run("(()=>{const e=document.querySelector('[data-testid=study-draw-surface]'),r=e.getBoundingClientRect();e.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,pointerId:3,clientX:r.left+.2*r.width,clientY:r.top+.4*r.height}));})()");
   await expect(present('study-note-editor'),true);await inputValue('study-note-text','Ação de qualidade: texto sintético');await click('study-note-save');
   await expect("document.querySelector('[data-testid=study-toggle]')?.textContent",'Marcações (2)');await click('study-select');
   await click('pdf-rotate-right');await expect("document.querySelector('[data-testid=pdf-paper]')?.dataset.viewRotation",'90');await expect("!!document.querySelector('.study-overlay [data-type=freetext]')",true);await click('pdf-rotate-reset');
   return {marks:2,modes:['single','spread','continuous']};
  });
  await memory('study_after_search_marks');
  const copy=join(app.getPath('userData'),'qualidade_copia.pdf');
  await studyStep('annotated_copy',async()=>{
   dialog.showSaveDialog=async()=>({canceled:false,filePath:copy});await click('save-pdf-copy');
   await expect("document.querySelector('.open-notice')?.textContent.includes('Cópia PDF anotada salva')",true);
   const b=fs.readFileSync(copy),src=fs.readFileSync(pdfs[0]);
   assert.ok(b.length>src.length);assert.deepEqual(b.subarray(0,src.length),src);assert.match(b.toString('latin1'),/\/Subtype\s*\/FreeText/);
   return {bytes:b.length,sha256:digest(copy)};
  });
  await closeAll();
  await studyStep('notebook_closed_documents_exports',async()=>{
   await click('export-marks');await expect(present('notebook'),true);
   await expect("document.querySelector('[data-testid=notebook-count]')?.textContent",'2 de 2 marcações');
   await expect("document.querySelectorAll('[data-testid=notebook-go]:disabled').length",2);
   const outputs=[];
   for(const format of ['txt','md','docx','pdf']){
    const output=join(app.getPath('userData'),'qualidade_caderno.'+format);
    dialog.showSaveDialog=async()=>({canceled:false,filePath:output});await selectValue('notebook-format',format);await click('notebook-export');
    await expect("document.querySelector('[data-testid=notebook-status]')?.textContent",'2 marcações exportadas: qualidade_caderno.'+format);
    const b=fs.readFileSync(output);assert.ok(b.length>100);
    if(format==='txt'||format==='md')assert.match(b.toString(),/Ação de qualidade: texto sintético/);
    if(format==='docx')assert.equal(b.readUInt32LE(0),0x04034b50);
    if(format==='pdf')assert.equal(b.subarray(0,5).toString(),'%PDF-');
    outputs.push({format,bytes:b.length,sha256:digest(output)});
   }
   await click('notebook-close');await expect(present('notebook'),false);
   return {outputs};
  });
  await studyStep('reopen_copy',async()=>{await open([copy]);await expect("document.querySelector('[data-testid=pdf-pagination]')?.textContent.trim()",'/ 100');await expect("document.querySelector('[data-testid=study-toggle]')?.textContent",'Marcações (0)');await page(100);await expect("document.querySelector('[data-testid=pdf-text]')?.textContent.includes('MARCADOR FINAL DE TESTE')",true);await closeAll();});
  await sleep(quick?1000:5000);await memory('study_closed');
  report.study.complete=report.study.steps.length===6&&report.study.steps.every(s=>s.pass);
 }

 async function phase4Step(id,fn){
  const start=performance.now();
  try{const details=await fn();report.phase4.steps.push({id,pass:true,ms:round(performance.now()-start),...details});progress('fase4 '+id+' OK');}
  catch(e){report.phase4.steps.push({id,pass:false,ms:round(performance.now()-start),error:String(e.message).slice(0,240)});throw e;}
 }
 async function phase4(){
  const [photoA,photoB,organizer,processSource,scanSource]=phase4Files;
  const output=name=>join(app.getPath('userData'),'qualidade_f4_'+name+'.pdf');
  const saved=path=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:path});};
  const details=(out,source)=>({bytes:fs.statSync(out).size,sha256:digest(out),...(source?{originalBytes:fs.statSync(source).size,economyPercent:round(100*(1-fs.statSync(out).size/fs.statSync(source).size))}:{})});
  const pagination=n=>expect("document.querySelector('[data-testid=pdf-pagination]')?.textContent.trim()",'/ '+n);
  async function verify(out,terms,rotation){
   await closeAll();await open([out],!terms);await selectValue('pdf-layout','single');
   if(terms){await pagination(terms.length);for(let i=0;i<terms.length;i++){await page(i+1);await expect("document.querySelector('[data-testid=pdf-text]')?.textContent.includes("+JSON.stringify(terms[i])+")",true);}}
   if(rotation){await page(rotation.page);await expect("document.querySelector('[data-testid=pdf-paper]')?.dataset.rotation",String(rotation.degrees));}
   await closeAll();
  }
  async function processing(source,scan=false){
   await open([source],scan);await selectValue('pdf-layout','single');await click('quick-processing');
   await expect(present('processing-dialog'),true);await expect("document.querySelector('[data-testid=processing-generate]')?.disabled",false);
  }
  async function generate(out){
   await click('processing-generate');await expect(present('processing-result'),true,120000);
   saved(out);await click('processing-save');await expect(present('processing-dialog'),false,120000);assert.ok(fs.statSync(out).size>100);
  }
  await phase4Step('blank_pdf',async()=>{
   const out=output('branco');await click('home-tab');await click('home-create-pdf');await expect(present('create-pdf-dialog'),true);saved(out);
   await click('create-pdf-save');await expect("document.querySelector('.open-notice')?.textContent.includes('Novo PDF criado:')",true);
   await open([out],true);await pagination(1);await closeAll();return details(out);
  });
  await phase4Step('image_pdf',async()=>{
   const out=output('imagens');await click('home-tab');await click('home-create-image-pdf');await expect(present('image-pdf-dialog'),true);
   dialog.showOpenDialog=async()=>({canceled:false,filePaths:[photoA,photoB]});await click('image-pdf-choose');await expect("document.querySelectorAll('[data-testid=image-pdf-row]').length",2,120000);
   saved(out);await click('image-pdf-save');await expect("document.querySelector('.open-notice')?.textContent.includes('PDF de imagens criado:')",true,120000);
   await open([out],true);await pagination(2);await closeAll();return details(out);
  });
  await phase4Step('organize_pdf',async()=>{
   const out=output('organizado');await open([organizer]);await click('quick-organizer');await expect("document.querySelectorAll('.organizer-thumb').length",3);
   await click('organizer-page-2');await click('organizer-duplicate');await expect("document.querySelectorAll('.organizer-thumb').length",4);
   saved(out);await click('organizer-save');await expect(present('organizer-dialog'),false,120000);
   await verify(out,['ALFA','BRAVO','BRAVO','CHARLIE']);return details(out,organizer);
  });
  await memory('phase4_after_create_organize');
  await phase4Step('crop_pdf',async()=>{
   const out=output('recortado');await processing(processSource);
   await inputValue('processing-margin-left','10');await inputValue('processing-margin-top','10');await inputValue('processing-range','1');
   await generate(out);await verify(out,['RECORTE ALFA','RECORTE BRAVO'],{page:2,degrees:90});return details(out,processSource);
  });
  await phase4Step('optimize_pdf',async()=>{
   const out=output('otimizado');await processing(processSource);await click('processing-mode-optimize');
   await generate(out);assert.ok(fs.statSync(out).size<fs.statSync(processSource).size);await verify(out,['RECORTE ALFA','RECORTE BRAVO']);return details(out,processSource);
  });
  await phase4Step('compress_scan',async()=>{
   const out=output('scan');await processing(scanSource,true);await click('processing-mode-scan');await selectValue('processing-quality','balanced');await click('processing-confirm');
   await generate(out);assert.ok(fs.statSync(out).size<fs.statSync(scanSource).size);await closeAll();await open([out],true);await selectValue('pdf-layout','single');await pagination(2);await page(2);await expect("document.querySelector('[data-testid=pdf-paper]')?.dataset.rotation",'90');await closeAll();return details(out,scanSource);
  });
  await sleep(quick?1000:5000);await memory('phase4_closed');
  report.phase4.complete=report.phase4.steps.length===6&&report.phase4.steps.every(s=>s.pass);
 }
 async function phase5(){
  const {runPhase5Checks}=require('./quality-phase5.cjs');
  async function check(id,fn){
   const t=performance.now();
   try{
    await fn();report.phase5.steps.push({id,pass:true,ms:round(performance.now()-t)});progress('fase5 '+id+' OK');
   }catch(e){report.phase5.steps.push({id,pass:false,ms:round(performance.now()-t),error:String(e.message).slice(0,240)});throw e;}
  }
  // Shared smoke uses number of attempts (50 ms apart), whereas quality expect takes milliseconds.
  await runPhase5Checks({run,check,expect:(code,wanted,attempts=160)=>expect(code,wanted,attempts*50),click,present,dialog,tempProfile,editorLab,structureLab,epubEditor});
  await memory('phase5_after_edit_compare');
  // Reopen all generated PDFs in the independent, existing PDF.js reader.
  await check('phase5_open_edited_pdf_copies',async()=>{
   for(const [name,pages,term] of [['editor-lab.pdf',2,'Status: APROVADO'],['editor-images.pdf',2,null],['estrutura-editada.pdf',3,null]]){
    const out=join(tempProfile,name);
    await closeAll();await open([out],term===null);
    await expect("document.querySelector('[data-testid=pdf-pagination]')?.textContent.trim()",'/ '+pages);
    if(term)await expect("document.querySelector('[data-testid=pdf-text]')?.textContent.includes("+JSON.stringify(term)+")",true);
    report.phase5.outputs.push({name,bytes:fs.statSync(out).size,sha256:digest(out)});
   }
   await closeAll();
   for(const name of ['comparacao.txt','f505-editado.epub']){
    const out=join(tempProfile,name);report.phase5.outputs.push({name,bytes:fs.statSync(out).size,sha256:digest(out)});
   }
  });
  await sleep(quick?1000:5000);await memory('phase5_closed');
  report.phase5.complete=report.phase5.steps.length===13&&report.phase5.steps.every(s=>s.pass);
 }
 try{
  await expect(present('shell'),true);report.startupMs=round(performance.now()-startTime);progress('startup '+report.startupMs+' ms');
  const loadedInitially=[...requestedAssets].filter(n=>/assets\/(?:pdf-module-|pdf-engine-|pdf-export-|epub-module-|pdf\.worker)/.test(n));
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
  await study();
  await phase4();
  await phase5();
  await phase6Report.runPhase6Quality({report,fixtures,profile:tempProfile,run,expect,click,present,dialog,closeAll,open,selectValue,inputValue,page,memory,progress,sleep,quick});
  await phase7Report.runPhase7Quality({report,fixtures,profile:tempProfile,run,expect,click,present,dialog,closeAll,memory,progress,sleep,quick});
  await phase8Report.runPhase8Quality({report,fixtures,profile:tempProfile,run,expect,click,present,dialog,closeAll,memory,progress,sleep,quick});
  report.checks.push({id:'phase8_workload',pass:report.phase8.complete},{id:'phase8_originals_unchanged',pass:report.phase8.originalsUnchanged},{id:'phase8_outputs_verified',pass:report.phase8.outputsVerified},{id:'phase8_inferences_verified',pass:phase8Report.inferenceComplete(report.phase8.inferences)});
  report.checks.push({id:'lazy_engines_opened',pass:['pdf-module-','epub-module-','pdf.worker'].every(name=>[...requestedAssets].some(n=>n.startsWith('assets/'+name)))},{id:'sqlite_integrity',pass:store.integrity()},{id:'originals_unchanged',pass:files.every((p,i)=>digest(p)===report.fixtures[i].sha256)},{id:'five_tabs_repeated',pass:report.cycles.length===(quick?1:5)},{id:'study_workload',pass:report.study.complete},{id:'compatibility_originals_unchanged',pass:compatFiles.every((p,i)=>digest(p)===report.compatibilityFixtures[i].sha256)},{id:'phase4_workload',pass:report.phase4.complete},{id:'phase4_originals_unchanged',pass:phase4Files.every((p,i)=>digest(p)===report.phase4.fixtures[i].sha256)},{id:'phase5_workload',pass:report.phase5.complete},{id:'phase5_originals_unchanged',pass:phase5Files.every((p,i)=>digest(p)===report.phase5.fixtures[i].sha256)},{id:'phase6_workload',pass:report.phase6.complete},{id:'phase6_originals_unchanged',pass:report.phase6.originalsUnchanged},{id:'phase7_workload',pass:report.phase7.complete},{id:'phase7_originals_unchanged',pass:report.phase7.originalsUnchanged},{id:'phase7_outputs_verified',pass:report.phase7.outputs.length===16&&report.phase7.pipelines.every(p=>p.hashesVerified)});
  report.complete=report.checks.every(c=>c.pass);
 }catch(e){report.error=String(e.message).slice(0,240);report.checks.push({id:'sqlite_integrity_after_error',pass:store.integrity()},{id:'originals_unchanged_after_error',pass:files.every((p,i)=>digest(p)===report.fixtures[i].sha256)&&compatFiles.every((p,i)=>digest(p)===report.compatibilityFixtures[i].sha256)&&phase4Files.every((p,i)=>digest(p)===report.phase4.fixtures[i].sha256)&&phase5Files.every((p,i)=>digest(p)===report.phase5.fixtures[i].sha256)&&phase6Report.unchanged(fixtures,report.phase6.fixtures)&&phase7Report.unchanged(fixtures,report.phase7.fixtures)&&phase8Report.unchanged(fixtures,report.phase8.fixtures)});}
 finally{dialog.showOpenDialog=original;dialog.showSaveDialog=originalSave;}
 const pdfTimes=report.openings.filter(r=>r.kind==='pdf').map(r=>r.ms);
 const get=stage=>report.memory.find(r=>r.stage===stage)?.median.workingSetMiB??null;
 const five=baselineCycleValues(report.memory,'open');
 const closed=baselineCycleValues(report.memory,'closed');
 report.summary={pdfMedianMs:median(pdfTimes),pdfP95Ms:percentile95(pdfTimes),pdfCount:pdfTimes.length,emptyMiB:get('empty'),onePdfMiB:get('one_pdf'),fiveTabsMedianMiB:completeMedian(five,quick?1:5),closedMedianMiB:median(closed),finalRestMiB:get('final_rest'),retentionMiB:memoryDelta(get('final_rest'),get('empty')),retentionPrivateMiB:memoryDelta(report.memory.find(r=>r.stage==='final_rest')?.median.privateMiB,report.memory.find(r=>r.stage==='empty')?.median.privateMiB),maxFiveTabsStageMedianMiB:five.length&&five.every(Number.isFinite)?Math.max(...five):null,studyFiveMiB:get('study_five_open'),studyAfterMarksMiB:get('study_after_search_marks'),studyClosedMiB:get('study_closed'),phase4AfterCreateOrganizeMiB:get('phase4_after_create_organize'),phase4ClosedMiB:get('phase4_closed'),phase5AfterEditCompareMiB:get('phase5_after_edit_compare'),phase5ClosedMiB:get('phase5_closed'),phase6BeforeOcrMiB:get('phase6_before_ocr'),phase6AfterOcrMiB:get('phase6_after_ocr'),phase6AfterConversionMiB:get('phase6_after_conversion'),phase6ClosedMiB:get('phase6_closed'),phase7BeforeMiB:get('phase7_before'),phase7AfterMiB:get('phase7_after'),phase7ClosedMiB:get('phase7_closed'),phase7RetentionMiB:memoryDelta(get('phase7_closed'),get('phase7_before')),phase8BeforeMiB:get('phase8_before'),phase8AfterUiMiB:get('phase8_after_ui'),phase8AfterInferenceMiB:get('phase8_after_inference'),phase8ClosedMiB:get('phase8_closed'),phase8RetentionMiB:memoryDelta(get('phase8_closed'),get('phase8_before')),targets:{startup:threshold(report.startupMs??null,5000),pdfP95:threshold(pdfTimes.length===20?percentile95(pdfTimes):null,3000),empty:threshold(get('empty'),250),onePdf:threshold(get('one_pdf'),500),fiveTabs:threshold(quick?null:completeMedian(five,5),1000)},note:'Indicative synthetic baseline, not a product acceptance verdict. No cold-cache or full representative corpus.'};
 return report;
}
module.exports={runQuality};
