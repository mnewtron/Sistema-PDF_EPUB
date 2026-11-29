'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pngInfo,jpegInfo}=require('./pdf-images.cjs');
async function runConversionChecks({run,check,expect,click,present,dialog,tempProfile,advOpen,advClose}){
 const base=path.resolve(__dirname,'../../resources/fixtures'),source=path.join(base,'estudo_busca.pdf'),scan=path.join(base,'ocr/digitalizado_demo.pdf'),protectedPdf=path.join(base,'estudo_impressao_bloqueada.pdf');
 const status=part=>"document.querySelector('[data-testid=convert-status]')?.textContent.includes("+JSON.stringify(part)+")";
 const set=async(id,value)=>run("(()=>{const e=document.querySelector('[data-testid="+id+"]');e.value="+JSON.stringify(String(value))+";e.dispatchEvent(new Event('change',{bubbles:true}));})()");
 const input=async(id,value)=>run("(()=>{const e=document.querySelector('[data-testid="+id+"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,"+JSON.stringify(value)+");e.dispatchEvent(new Event('input',{bubbles:true}));})()");
 async function open(pdf){await advClose();await advOpen([pdf]);await run("Array.from(document.querySelectorAll('.ribbon-tabs button')).find(e=>e.textContent==='Arquivo')?.click()");await expect(present('convert-pdf'),true);await click('convert-pdf');await expect(present('convert-dialog'),true);}
 async function close(){if(await run(present('convert-dialog'))){await click('convert-close');await expect(present('convert-dialog'),false);}await advClose();}
 const ready=()=>expect("!document.querySelector('[data-testid=convert-submit]')?.disabled",true);
 async function save(f){dialog.showSaveDialog=async()=>({canceled:false,filePath:f});await click('convert-submit');await expect(status('Salvo:'),true,500);}
 await check('f605a_txt_pdf_aberto_utf8_intervalo_e_original',async()=>{
  const old=dialog.showSaveDialog,before=fs.readFileSync(source),f=path.join(tempProfile,'convert.txt');
  try{await open(source);await ready();await click('convert-custom');await input('convert-range','2');await ready();await save(f);const b=fs.readFileSync(f);assert.equal(b.subarray(0,3).toString('hex'),'efbbbf');assert.match(b.toString(),/Página 2/);assert.match(b.toString(),/ação AÇÃO/);assert.doesNotMatch(b.toString(),/Página 1/);assert.deepEqual(fs.readFileSync(source),before);}
  finally{dialog.showSaveDialog=old;await close();}
 });
 await check('f605a_png_pagina_atual_dpi',async()=>{
  const old=dialog.showSaveDialog,f=path.join(tempProfile,'convert.png');
  try{await open(source);await ready();await set('convert-format','png');await click('convert-current');await set('convert-dpi','96');await ready();await save(f);const i=pngInfo(fs.readFileSync(f));assert.ok(i.width>400&&i.height>400);}
  finally{dialog.showSaveDialog=old;await close();}
 });
 await check('f605a_jpeg_varias_paginas_em_pasta_nova',async()=>{
  const old=dialog.showOpenDialog,before=fs.readFileSync(scan);
  try{await open(scan);await ready();await set('convert-format','jpeg');await set('convert-dpi','150');await click('convert-all');await ready();dialog.showOpenDialog=async()=>({canceled:false,filePaths:[tempProfile]});await click('convert-submit');await expect(status('Salvo:'),true,500);const folders=fs.readdirSync(tempProfile).filter(n=>n.startsWith('MarcialReader_paginas_'));assert.equal(folders.length,1);const dir=path.join(tempProfile,folders[0]);assert.deepEqual(fs.readdirSync(dir),['pagina-000001.jpg','pagina-000002.jpg']);for(const n of fs.readdirSync(dir))assert.ok(jpegInfo(fs.readFileSync(path.join(dir,n))).width>400);assert.deepEqual(fs.readFileSync(scan),before);}
  finally{dialog.showOpenDialog=old;await close();}
 });
 await check('f605a_intervalo_cancelamento_sobrescrita_e_projeto',async()=>{
  const old=dialog.showSaveDialog,f=path.join(tempProfile,'convert.txt'),before=fs.readFileSync(f);
  try{await open(source);await ready();await click('convert-custom');await input('convert-range','99');await expect(present('convert-range-error'),true);await expect("document.querySelector('[data-testid=convert-submit]').disabled",true);await click('convert-all');await ready();dialog.showSaveDialog=async()=>({canceled:true});await click('convert-submit');await expect(status('Salvamento cancelado'),true);await ready();dialog.showSaveDialog=async()=>({canceled:false,filePath:f});await click('convert-submit');await expect(status('existe'),true);assert.deepEqual(fs.readFileSync(f),before);await ready();dialog.showSaveDialog=async()=>({canceled:false,filePath:path.join(base,'blocked-conversion.txt')});await click('convert-submit');await expect(status('fora da pasta'),true);assert.equal(fs.existsSync(path.join(base,'blocked-conversion.txt')),false);}
  finally{dialog.showSaveDialog=old;await close();}
 });
 await check('f605a_pdf_protegido_e_digitalizado_sem_texto',async()=>{
  try{await open(protectedPdf);await expect(present('convert-blocked'),true);await expect("document.querySelector('[data-testid=convert-submit]').disabled",true);await close();await open(scan);await ready();await click('convert-submit');await expect(status('OCR necessário')+"||"+status('precisa de OCR'),true,500);}
  finally{await close();}
 });
}
module.exports={runConversionChecks};
