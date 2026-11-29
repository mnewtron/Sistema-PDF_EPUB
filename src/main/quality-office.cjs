'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {archive}=require('./office-import.cjs');
const {zip}=require('./notebook.cjs');
async function runOfficeChecks({run,check,expect,click,present,dialog,tempProfile,advOpen,advClose,chooseLayout,activePage}){
 const base=path.resolve(__dirname,'../../resources/fixtures'),source=path.join(base,'estudo_busca.pdf');
 const fx=ext=>path.join(base,'office','estudo.'+ext);
 const status=(id,part)=>"document.querySelector('[data-testid="+id+"]')?.textContent.includes("+JSON.stringify(part)+")";
 const set=async(id,value)=>run("(()=>{const e=document.querySelector('[data-testid="+id+"]');e.value="+JSON.stringify(value)+";e.dispatchEvent(new Event('change',{bubbles:true}));})()");
 async function ribbon(){await run("Array.from(document.querySelectorAll('.ribbon-tabs button')).find(e=>e.textContent==='Arquivo')?.click()");}
 async function openOffice(ext){await ribbon();await click('office-open');await expect(present('office-dialog'),true);dialog.showOpenDialog=async()=>({canceled:false,filePaths:[fx(ext)]});await click('office-choose');await expect(present('office-preview'),true);}
 async function closeOffice(){if(await run(present('office-dialog'))){await click('office-close');await expect(present('office-dialog'),false);}}
 async function openConvert(){await advClose();await advOpen([source]);await ribbon();await click('convert-pdf');await expect(present('convert-dialog'),true);await expect("!document.querySelector('[data-testid=convert-submit]').disabled",true);}
 async function closeConvert(){if(await run(present('convert-dialog'))){await click('convert-close');await expect(present('convert-dialog'),false);}await advClose();}
 const textExpr="document.querySelector('.pdf-text-layer')?.textContent";
 async function verifyPdf(f,expected){
   await advClose();await advOpen([f]);await chooseLayout('single');await activePage(1);
   await expect("Array.from(document.querySelectorAll('.textLayer,.pdf-text-layer')).some(e=>e.textContent.includes("+JSON.stringify(expected)+"))",true,500);
   await advClose();
 }
 for(const format of ['docx','xlsx','pptx']){
  await check('f605b_pdf_para_'+format,async()=>{
   const old=dialog.showSaveDialog,original=fs.readFileSync(source),f=path.join(tempProfile,'pdf-to-'+format+'.'+format);
   try{await openConvert();await set('convert-format',format);await expect("!document.querySelector('[data-testid=convert-submit]').disabled",true);dialog.showSaveDialog=async()=>({canceled:false,filePath:f});await click('convert-submit');await expect(status('convert-status','Salvo:'),true,500);
    const parts=await archive(fs.readFileSync(f),format);const xml=Object.values(parts).join('');assert.match(xml,/Ação/);assert.match(xml,/Página 2/);assert.deepEqual(fs.readFileSync(source),original);
   }finally{dialog.showSaveDialog=old;await closeConvert();}
  });
 }
 for(const [ext,expected] of [['docx','Ação'],['xlsx','Caderno'],['pptx','Introdução'],['html','Ação']]){
  await check('f605b_'+ext+'_para_pdf',async()=>{
   const old=dialog.showOpenDialog,save=dialog.showSaveDialog,original=fs.readFileSync(fx(ext)),f=path.join(tempProfile,'from-'+ext+'.pdf');
   try{
    await advClose();await openOffice(ext);await expect(status('office-preview',expected),true);
    if(ext==='html')await expect(status('office-preview','NÃO EXECUTAR'),false);
    dialog.showSaveDialog=async()=>({canceled:false,filePath:f});await click('office-save');await expect(status('office-status','Salvo:'),true,500);assert.match(fs.readFileSync(f).subarray(0,8).toString(),/^%PDF-/);assert.deepEqual(fs.readFileSync(fx(ext)),original);
    await closeOffice();await verifyPdf(f,expected);
   }finally{dialog.showOpenDialog=old;dialog.showSaveDialog=save;await closeOffice();await advClose();}
  });
 }
 await check('f605b_cancelamento_e_sobrescrita_e_projeto',async()=>{
  const old=dialog.showOpenDialog,save=dialog.showSaveDialog,f=path.join(tempProfile,'from-docx.pdf'),before=fs.readFileSync(f);
  try{await advClose();await openOffice('docx');dialog.showOpenDialog=async()=>({canceled:true});await click('office-choose');await expect(status('office-status','Seleção cancelada'),true);await expect(present('office-preview'),true);
   dialog.showSaveDialog=async()=>({canceled:true});await click('office-save');await expect(status('office-status','Salvamento cancelado'),true);
   dialog.showSaveDialog=async()=>({canceled:false,filePath:f});await click('office-save');await expect(status('office-status','existe'),true);assert.deepEqual(fs.readFileSync(f),before);
   dialog.showSaveDialog=async()=>({canceled:false,filePath:path.join(base,'blocked-office.pdf')});await click('office-save');await expect(status('office-status','fora da pasta'),true);assert.equal(fs.existsSync(path.join(base,'blocked-office.pdf')),false);
   const bad=path.join(tempProfile,'active.docx');
   fs.writeFileSync(bad,zip([['[Content_Types].xml','<Types/>'],['word/document.xml','<document/>'],['word/vbaProject.bin','fixture']]));
   dialog.showOpenDialog=async()=>({canceled:false,filePaths:[bad]});await click('office-choose');await expect(status('office-status','conteúdo ativo bloqueado'),true);await expect("document.querySelector('[data-testid=office-save]').disabled",true);
   const protectedFile=path.join(tempProfile,'protected.xlsx'),parts=await archive(fs.readFileSync(fx('xlsx')),'xlsx');
   parts['xl/worksheets/sheet1.xml']=parts['xl/worksheets/sheet1.xml'].replace('</worksheet>','<sheetProtection sheet="1"/></worksheet>');
   fs.writeFileSync(protectedFile,zip(Object.entries(parts)));
   dialog.showOpenDialog=async()=>({canceled:false,filePaths:[protectedFile]});await click('office-choose');await expect(status('office-status','Planilha protegida'),true);await expect("document.querySelector('[data-testid=office-save]').disabled",true);

  }finally{dialog.showOpenDialog=old;dialog.showSaveDialog=save;await closeOffice();}
 });
}
module.exports={runOfficeChecks};
