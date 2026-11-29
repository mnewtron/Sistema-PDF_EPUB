'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {source}=require('./ocr-pdf.cjs');
async function runOcrBatchChecks({run,check,expect,click,present,dialog,tempProfile}){
 const open=async()=>{await expect(present('shell'),true);if(!(await run("!!document.querySelector('.ribbon-tabs')")))await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'F8',bubbles:true}))");await expect("!!document.querySelector('.ribbon-tabs')",true);await run("Array.from(document.querySelectorAll('.ribbon-tabs button')).find(e=>e.textContent==='Ferramentas').click()");await click('ocr-batch-open');await expect(present('ocr-batch-dialog'),true);await expect("document.querySelectorAll('[data-testid=batch-queue-row]').length",3);};
 const close=async()=>{if(await run(present('ocr-batch-dialog'))){await click('batch-close');await expect(present('ocr-batch-dialog'),false);}};
 const select=async(id,value)=>{await run("(()=>{const x=document.querySelector('[data-testid="+id+"]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(x,"+JSON.stringify(value)+");x.dispatchEvent(new Event('change',{bubbles:true}));})()");await expect("document.querySelector('[data-testid="+id+"]').value",value);};
 const finished=async()=>expect("document.querySelector('[data-testid=batch-state]')?.textContent",'Encerrado',1800);
 const status=()=>run("window.marcialReader.ocrBatchStatus()");
 const count=(id,v)=>expect("document.querySelector('[data-testid=batch-result-"+id+"] [data-status]')?.dataset.status",v);
 await check('f604_fila_idiomas_ordem_e_ipc',async()=>{
  try{await open();await click('batch-select-failure');await expect("document.querySelectorAll('[data-testid=batch-queue-row]').length",4);await click('batch-up-failure');
   assert.match(await run("Array.from(document.querySelectorAll('[data-testid=batch-queue-row]')).map(x=>x.textContent).join('|')"),/Falha simulada.*PDF digitalizado/);
   await select('batch-language-por','por+eng');await click('batch-all');await expect("document.querySelectorAll('[data-testid=batch-queue-row]').length",7);
   await click('batch-clear-list');await expect("document.querySelector('[data-testid=batch-start]').disabled",true);
   for(const bad of [{version:1,items:[{id:'eng',language:'eng',path:'C:/x.pdf'}]},{version:1,items:[{id:'../x',language:'eng'}]},{version:1,items:[{id:'eng',language:'eng'},{id:'eng',language:'eng'}]}])assert.equal((await run('window.marcialReader.ocrBatchStart('+JSON.stringify(bad)+')')).ok,false);
  }finally{await close();}
 });
 await check('f604_lote_real_falha_independente_e_progresso',async()=>{
  try{await open();await click('batch-select-failure');await click('batch-up-failure');await click('batch-start');await finished();
   for(const id of ['por','eng','pdf'])await count(id,'done');await count('failure','error');
   const s=(await status()).value;assert.equal(s.counts.done,3);assert.equal(s.counts.error,1);assert.equal(s.finished,4);assert.equal(s.processedSteps,4);assert.equal(s.totalSteps,5);assert.equal(s.pdfReady,true);
   assert.ok(s.items.find(x=>x.id==='eng').accuracy>=95);
   await click('batch-result-pdf');await expect("document.querySelector('[data-testid=batch-text]').value.includes('Optical character recognition')",true);
  }finally{await close();}
 });
 await check('f604_relatorio_pdf_exclusivos_e_originais',async()=>{
  const oldSave=dialog.showSaveDialog,original=source().bytes,txt=path.join(tempProfile,'f604-report.txt'),pdf=path.join(tempProfile,'f604-output.pdf');
  try{await open();await click('batch-start');await finished();assert.equal((await status()).value.counts.done,3);
   dialog.showSaveDialog=async()=>({canceled:true});await click('batch-report');await expect("document.querySelector('[data-testid=batch-message]').textContent.includes('cancelado')",true);
   dialog.showSaveDialog=async()=>({canceled:false,filePath:txt});await click('batch-report');await expect("document.querySelector('[data-testid=batch-message]').textContent.includes('Salvo:')",true);
   const data=fs.readFileSync(txt);assert.match(data.toString(),/Concluídos: 3/);assert.match(data.toString(),/MarcialReader/);
   await click('batch-report');await expect("document.querySelector('[data-testid=batch-message]').textContent.includes('existe')",true);assert.deepEqual(fs.readFileSync(txt),data);
   dialog.showSaveDialog=async()=>({canceled:false,filePath:pdf});await click('batch-pdf');await expect("document.querySelector('[data-testid=batch-message]').textContent.includes('Salvo:')",true);
   assert.deepEqual(fs.readFileSync(pdf).subarray(0,original.length),original);assert.deepEqual(source().bytes,original);
  }finally{dialog.showSaveDialog=oldSave;await close();}
 });
 await check('f604_cancelamento_e_reinicio_do_lote',async()=>{
  try{await open();await click('batch-all');await click('batch-start');await expect("document.querySelector('[data-testid=batch-state]')?.textContent",'Em execução');
   await click('batch-cancel');await expect("document.querySelector('[data-testid=batch-state]')?.textContent",'Cancelado',500);
   const s=(await status()).value;assert.ok(s.counts.canceled>=1);assert.equal(s.counts.queued+s.counts.running,0);
   await expect("!document.querySelector('[data-testid=batch-report]').disabled",true);
   await click('batch-clear-list');await click('batch-select-eng');await click('batch-start');await finished();await count('eng','done');assert.equal((await status()).value.total,1);
  }finally{await close();}
 });
 await check('f604_diagnostico_wia_sem_captura',async()=>{
  try{await open();await click('batch-scanner');await expect(present('batch-scanner-result'),true,500);
   const r=await run('window.marcialReader.ocrBatchScanner()');assert.equal(r.ok,true);assert.ok(['detected','none','unavailable'].includes(r.value.status));assert.equal(r.value.acquisitionEnabled,false);
  }finally{await close();}
 });
}
module.exports={runOcrBatchChecks};
