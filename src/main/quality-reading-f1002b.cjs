'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const NAMES=['f1002b_pdf_1_7.pdf','f1002b_pdf_2_0.pdf','f1002b_epub2.epub','f1002b_epub3.epub','f1002b_layout_fixo.epub'];
async function runReadingChecks({run,check,expect,click,dialog,advOpen,advClose,chooseLayout,pdfService}){
 const files=NAMES.map(n=>path.join(__dirname,'../../resources/fixtures',n)),hash=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');
 const before=files.map(hash),old=dialog.showOpenDialog;
 const text="document.querySelector('[data-testid=pdf-text]')?.textContent";
 const epub="document.querySelector('[data-testid=epub-content]')";
 const ready="document.querySelector('[data-testid=pdf-paper]')?.dataset.ready==='true'";
 const open=async file=>{await advClose();await advOpen([file]);};
 try{
  for(const [i,version] of [[0,'1.7'],[1,'2.0']])await check('f1002b_pdf_'+version.replace('.','_'),async()=>{
   await open(files[i]);await chooseLayout('single');await expect(ready,true,1200);
   await expect(text+"?.includes("+JSON.stringify('Ação e revisão PDF '+version)+")",true,1200);
   await expect("document.querySelector('[data-testid=pdf-pagination]')?.textContent",' / 2');
   const color="(()=>{const c=document.querySelector('[data-testid=pdf-paper] canvas');if(!c?.width||!c.height)return false;const [r,g,b]=c.getContext('2d').getImageData(Math.floor(c.width*60/420),Math.floor(c.height*240/420),1,1).data;return Math.max(r,g,b)-Math.min(r,g,b)>40})()";
   await expect(color,true,1200);
   await click('pdf-next');await expect(ready,true,1200);await expect(text+"?.includes('Página dois - orientação')",true,1200);
   await expect("document.querySelector('[data-testid=pdf-paper]')?.dataset.renderPage",'2',1200);
  });
  for(const [i,version] of [[2,2],[3,3]])await check('f1002b_epub_'+version+'_semantica',async()=>{
   await open(files[i]);await expect(epub+"?.textContent.includes('Ação e revisão de texto.')",true,1200);
   await expect(epub+"?.querySelector('[data-epub-anchor=rtl]')?.getAttribute('dir')",'rtl');
   await expect(epub+"?.querySelector('[data-epub-anchor=rtl]')?.getAttribute('lang')",'ar');
   await expect("getComputedStyle("+epub+".querySelector('[data-epub-anchor=rtl]')).direction",'rtl');
   await expect(epub+"?.querySelector('th[colspan]')?.colSpan",2);
   await expect(epub+"?.querySelector('th[rowspan]')?.rowSpan",2);
   await expect(epub+"?.querySelector('th[rowspan]')?.scope",'row');
   await expect(epub+"?.querySelector('tfoot')?.textContent",'Fim');
   await expect(epub+"?.querySelector('img')?.naturalWidth",2,1200);
   await expect(epub+"?.querySelector('img')?.src.startsWith('blob:')",true);
   await expect("(()=>{const e="+epub+".querySelector('[data-epub-anchor=invalid]');return !e.hasAttribute('dir')&&!e.hasAttribute('lang')&&!e.hasAttribute('style')&&!e.hasAttribute('onclick')})()",true);
  });
  await check('f1002b_layout_fixo_diagnostico',async()=>{
   await advClose();dialog.showOpenDialog=async()=>({canceled:false,filePaths:[files[4]]});await click('quick-open');
   await expect("document.querySelector('.open-notice[role=alert]')?.textContent.includes('EPUB de layout fixo não suportado')",true,1200);
   await expect("document.querySelectorAll('.tab-pair').length",0);
  });
  await check('f1002b_pdf_duas_paginas_previa',async()=>{
   await open(files[1]);await chooseLayout('spread');await expect("document.querySelectorAll('.pdf-spread canvas').length",2);
   await click('quick-print');await expect("!!document.querySelector('[data-testid=print-preview]')",true,1200);
   await expect("document.querySelector('[data-testid=print-count]')?.textContent",'Página 1 de 2 · PDF 1');
   await click('print-cancel');await expect("!!document.querySelector('[data-testid=print-dialog]')",false);
  });
  await check('f1002b_originais_e_recursos',async()=>{
   await advClose();for(let i=0;i<200&&pdfService.resourceSnapshot().openLeases;i++)await new Promise(r=>setTimeout(r,25));
   assert.deepEqual(files.map(hash),before);assert.equal(pdfService.resourceSnapshot().openLeases,0);assert.equal(pdfService.resourceSnapshot().leasedBytes,0);
  });
 }finally{
  if(await run("!!document.querySelector('[data-testid=print-dialog]')"))await click('print-cancel');
  dialog.showOpenDialog=old;await advClose();
 }
}
module.exports={NAMES,runReadingChecks};
