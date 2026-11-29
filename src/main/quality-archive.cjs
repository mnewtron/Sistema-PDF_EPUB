'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {epubParts}=require('./epub-conversion.cjs');
async function runArchiveChecks({run,check,expect,click,present,dialog,tempProfile,advOpen,advClose,chooseLayout,activePage}){
 const base=path.resolve(__dirname,'../../resources/fixtures'),source=path.join(base,'estudo_busca.pdf');
 const exportPath=path.join(tempProfile,'f605c-book.epub'),pdfaPath=path.join(tempProfile,'f605c-archive.pdf');
 const status=(id,part)=>"document.querySelector('[data-testid="+id+"]')?.textContent.includes("+JSON.stringify(part)+")";
 const set=async(id,value)=>run("(()=>{const e=document.querySelector('[data-testid="+id+"]');e.value="+JSON.stringify(value)+";e.dispatchEvent(new Event('change',{bubbles:true}));})()");
 async function ribbon(){await run("Array.from(document.querySelectorAll('.ribbon-tabs button')).find(e=>e.textContent==='Arquivo')?.click()");}
 async function openConvert(){await advClose();await advOpen([source]);await ribbon();await click('convert-pdf');await expect(present('convert-dialog'),true);await expect("!document.querySelector('[data-testid=convert-submit]').disabled",true);}
 async function closeConvert(){if(await run(present('convert-dialog'))){await click('convert-close');await expect(present('convert-dialog'),false);}await advClose();}
 async function closeOffice(){if(await run(present('office-dialog'))){await click('office-close');await expect(present('office-dialog'),false);}}
 async function importBook(file){await advClose();await ribbon();await click('office-open');await expect(present('office-dialog'),true);dialog.showOpenDialog=async()=>({canceled:false,filePaths:[file]});await click('office-choose');}
 await check('f605c_pdf_para_epub',async()=>{
  const save=dialog.showSaveDialog,original=fs.readFileSync(source);
  try{await openConvert();await set('convert-format','epub');dialog.showSaveDialog=async()=>({canceled:false,filePath:exportPath});await click('convert-submit');await expect(status('convert-status','Salvo:'),true,500);const parts=await epubParts(fs.readFileSync(exportPath));assert.match(parts['EPUB/chapter1.xhtml'],/Ação/);assert.match(parts['EPUB/nav.xhtml'],/Página 2/);assert.deepEqual(fs.readFileSync(source),original);await closeConvert();await advOpen([exportPath]);await expect(present('epub-reader'),true);await expect(status('epub-content','Ação'),true,500);await expect(status('epub-toc','Página 2'),true);}
  finally{dialog.showSaveDialog=save;await closeConvert();}
 });
 await check('f605c_epub2_e_epub3_para_pdf',async()=>{
  const old=dialog.showOpenDialog,save=dialog.showSaveDialog;
  try{
   for(const v of [2,3]){
    const file=path.join(base,'MarcialReader_teste_epub'+v+'.epub'),original=fs.readFileSync(file),dest=path.join(tempProfile,'f605c-epub'+v+'.pdf');
    await importBook(file);await expect(present('office-preview'),true);await expect(status('office-preview','Introdução'),true);await expect(status('office-preview','Personalização'),true);
    dialog.showSaveDialog=async()=>({canceled:false,filePath:dest});await click('office-save');await expect(status('office-status','Salvo:'),true,500);assert.deepEqual(fs.readFileSync(file),original);
    await closeOffice();await advOpen([dest]);await chooseLayout('single');await activePage(1);await expect("Array.from(document.querySelectorAll('.textLayer,.pdf-text-layer')).some(e=>e.textContent.includes('Introdução'))",true,500);await advClose();
   }
  }finally{dialog.showOpenDialog=old;dialog.showSaveDialog=save;await closeOffice();await advClose();}
 });
 await check('f605c_epub_ativo_e_cancelamento',async()=>{
  const old=dialog.showOpenDialog,save=dialog.showSaveDialog;
  try{await importBook(path.join(base,'editor_lab_epub.epub'));await expect(present('office-preview'),true);dialog.showOpenDialog=async()=>({canceled:true});await click('office-choose');await expect(status('office-status','Seleção cancelada'),true);await expect(present('office-preview'),true);dialog.showSaveDialog=async()=>({canceled:true});await click('office-save');await expect(status('office-status','Salvamento cancelado'),true);
   dialog.showOpenDialog=async()=>({canceled:false,filePaths:[path.join(base,'epub_conteudo_ativo_teste.epub')]});await click('office-choose');await expect(status('office-status','ativo bloqueado'),true);await expect("document.querySelector('[data-testid=office-save]').disabled",true);
  }finally{dialog.showOpenDialog=old;dialog.showSaveDialog=save;await closeOffice();}
 });
 await check('f605c_pdfa_visual_e_reabertura',async()=>{
  const save=dialog.showSaveDialog,original=fs.readFileSync(source);
  try{await openConvert();await set('convert-format','pdfa');await expect("document.querySelector('[data-testid=convert-dialog]').textContent.includes('validação independente')",true);
   dialog.showSaveDialog=async()=>({canceled:false,filePath:pdfaPath});await click('convert-submit');await expect(status('convert-status','Candidato:'),true,500);
   const b=fs.readFileSync(pdfaPath).toString('latin1');assert.match(b,/<pdfaid:part>2<\/pdfaid:part>/);assert.match(b,/\/OutputIntents/);assert.deepEqual(fs.readFileSync(source),original);
   await closeConvert();await advOpen([pdfaPath]);await chooseLayout('single');await activePage(1);await advClose();
  }finally{dialog.showSaveDialog=save;await closeConvert();}
 });
}
module.exports={runArchiveChecks};
