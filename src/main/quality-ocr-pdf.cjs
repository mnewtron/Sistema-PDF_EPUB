'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {source}=require('./ocr-pdf.cjs');
async function runOcrPdfChecks({run,check,expect,click,present,dialog,tempProfile,advOpen,advClose,chooseLayout,setPage,activePage,setSearch,searchCount}){
 const original=path.resolve(__dirname,'../../resources/fixtures/ocr/digitalizado_demo.pdf'),output=path.join(tempProfile,'f602-pesquisavel.pdf');
 const originalBytes=source().bytes;
 const open=async()=>{
  if(!(await run("!!document.querySelector('.ribbon-tabs')")))await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'F8',bubbles:true}))");
  await run("Array.from(document.querySelectorAll('.ribbon-tabs button')).find(e=>e.textContent==='Ferramentas').click()");
  await click('ocr-pdf-open');await expect(present('ocr-pdf-dialog'),true);await expect(present('ocr-pdf-image'),true);
 };
 const close=async()=>{if(await run(present('ocr-pdf-dialog'))){await click('ocr-pdf-close');await expect(present('ocr-pdf-dialog'),false);}};
 const generate=async()=>{await click('ocr-pdf-run');await expect(present('ocr-pdf-result'),true,1400);};
 await check('f602_previa_duas_paginas_e_ipc_restrito',async()=>{
  try{
   await open();await expect("document.querySelector('[data-testid=ocr-pdf-page]').textContent.includes('1 / 2')",true);
   const a=await run("document.querySelector('[data-testid=ocr-pdf-image]').src");
   await click('ocr-pdf-next');await expect("document.querySelector('[data-testid=ocr-pdf-page]').textContent.includes('2 / 2')",true);
   assert.notEqual(await run("document.querySelector('[data-testid=ocr-pdf-image]').src"),a);
   await click('ocr-pdf-prev');await expect("document.querySelector('[data-testid=ocr-pdf-image]').src",a);
   for(const j of [{version:1,language:'auto',path:'C:/pessoal.pdf'},{version:1,language:'-c invalid'},{version:1,language:'auto',bytes:[1]}])assert.equal((await run('window.marcialReader.ocrPdfRun('+JSON.stringify(j)+')')).ok,false);
   assert.equal((await run('window.marcialReader.ocrPdfSave()')).ok,false);
  }finally{await close();}
 });
 await check('f602_ocr_real_duas_paginas_e_publicacao_exclusiva',async()=>{
  const save=dialog.showSaveDialog;
  try{
   await open();await generate();
   const score=()=>run("document.querySelector('[data-testid=ocr-pdf-score]').textContent");
   const pct=t=>Number(t.match(/([\d,.]+)%/)[1].replace(',','.'));
   assert.ok(pct(await score())>=95);
   await expect("document.querySelector('[data-testid=ocr-pdf-text]').value.includes('MarcialReader')",true);
   await click('ocr-pdf-next');await expect("document.querySelector('[data-testid=ocr-pdf-text]').value.includes('Optical character recognition')",true);
   assert.ok(pct(await score())>=95);
   dialog.showSaveDialog=async()=>({canceled:true});await click('ocr-pdf-save');await expect("document.querySelector('[data-testid=ocr-pdf-message]').textContent.includes('cancelado')",true);
   dialog.showSaveDialog=async()=>({canceled:false,filePath:original});await click('ocr-pdf-save');await expect("document.querySelector('[data-testid=ocr-pdf-message]').textContent.includes('existe')",true);
   dialog.showSaveDialog=async()=>({canceled:false,filePath:output});await click('ocr-pdf-save');await expect("document.querySelector('[data-testid=ocr-pdf-message]').textContent.includes('Salvo:')",true);
   assert.deepEqual(fs.readFileSync(output).subarray(0,originalBytes.length),originalBytes);assert.deepEqual(source().bytes,originalBytes);
  }finally{dialog.showSaveDialog=save;await close();}
 });
 await check('f602_aparencia_e_camada_texto_pdfjs',async()=>{
  const openDialog=dialog.showOpenDialog;
  try{
   await advClose();await advOpen([original]);await chooseLayout('single');
   await expect("document.querySelector('[data-testid=pdf-pagination]')?.textContent",' / 2');
   await click('pdf-actual-size');await expect("document.querySelector('[data-testid=pdf-zoom]').textContent",'100%');
   const pixels=[];
   const data="document.querySelector('[data-testid=pdf-paper] canvas').toDataURL()";
   for(let i=1;i<=2;i++){await setPage(i);await activePage(i);await expect("document.querySelector('[data-testid=pdf-text]').textContent.trim()", '');pixels.push(await run(data));}
   await advClose();await advOpen([output]);await chooseLayout('single');await click('pdf-actual-size');await expect("document.querySelector('[data-testid=pdf-zoom]').textContent",'100%');
   await expect("document.querySelector('[data-testid=pdf-pagination]')?.textContent",' / 2');
   for(let i=1;i<=2;i++){await setPage(i);await activePage(i);await expect("document.querySelector('[data-testid=pdf-text]').textContent.includes('MarcialReader')",true);assert.equal(await run(data),pixels[i-1],'Renderização '+i);}
  }finally{dialog.showOpenDialog=openDialog;await advClose();}
 });
 await check('f602_busca_e_navegacao_na_copia',async()=>{
  const openDialog=dialog.showOpenDialog;
  try{
   await advClose();await advOpen([output]);await chooseLayout('single');await activePage(1);
   if(!await run(present('search-panel')))await click('quick-search');await expect(present('search-panel'),true);
   await setSearch('Optical character recognition');await searchCount(1);await click('search-hit-0');await activePage(2);
   await expect("document.querySelectorAll('.pdf-search-marker.active').length>0",true);
   if(await run(present('search-panel')))await click('quick-search');
   assert.deepEqual(source().bytes,originalBytes);
  }finally{dialog.showOpenDialog=openDialog;await advClose();}
 });
}
module.exports={runOcrPdfChecks};
