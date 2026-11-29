'use strict';
const assert=require('node:assert/strict');
const {fixture}=require('./ocr-lab.cjs');
async function runPhase6Checks({run,check,expect,click,present}){
 const open=async()=>{
  if(!(await run("!!document.querySelector('.ribbon-tabs')")))await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'F8',bubbles:true}))");
  await run("Array.from(document.querySelectorAll('.ribbon-tabs button')).find(e=>e.textContent==='Ferramentas').click()");
  await click('ocr-open');await expect(present('ocr-dialog'),true);
 };
 const select=async(id,value)=>run("(()=>{const x=document.querySelector('[data-testid="+id+"]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(x,"+JSON.stringify(value)+");x.dispatchEvent(new Event('change',{bubbles:true}));})()");
 async function close(){if(await run(present('ocr-dialog'))){await click('ocr-close');await expect(present('ocr-dialog'),false);}}
 await check('f601_ocr_interface_e_motor',async()=>{
  try{await open();await expect("!!document.querySelector('[data-testid=ocr-runtime]')?.textContent.includes('tesseract')",true,200);await expect("!!document.querySelector('[data-testid=ocr-preview]')?.src.startsWith('data:image/png;')",true);const s=await run('window.marcialReader.ocrStatus()');assert.equal(s.ok,true,JSON.stringify(s));assert.deepEqual(s.value.languages,['por','eng']);}finally{await close();}
 });
 for(const id of ['por','eng']){
  await check('f601_ocr_real_'+id,async()=>{
   const before=fixture(id).bytes;
   try{
    await open();
    await expect("!document.querySelector('[data-testid=ocr-run]')?.disabled",true,200);
    if(id==='eng')await select('ocr-fixture','eng');
    await expect("!document.querySelector('[data-testid=ocr-run]')?.disabled && !!document.querySelector('[data-testid=ocr-preview]')",true,200);
    await click('ocr-run');await expect(present('ocr-output'),true,400);
    const actual=await run("document.querySelector('[data-testid=ocr-text]').value");
    assert.ok(actual.includes('MarcialReader'),actual);
    const score=require('./ocr-lab.cjs').accuracy(actual,fixture(id).meta.reference);
    assert.ok(score>=95,'Acurácia '+id+' = '+score+'%');
    assert.deepEqual(fixture(id).bytes,before);
   }finally{await close();}
  });
 }
 await check('f601_ocr_idiomas_combinados',async()=>{
  try{
   await open();await expect("!document.querySelector('[data-testid=ocr-run]')?.disabled",true,200);
   await select('ocr-language','por+eng');await expect("document.querySelector('[data-testid=ocr-language]').value",'por+eng');
   await click('ocr-run');await expect(present('ocr-output'),true,400);
   const actual=await run("document.querySelector('[data-testid=ocr-text]').value");
   assert.ok(require('./ocr-lab.cjs').accuracy(actual,fixture('por').meta.reference)>=95);
  }finally{await close();}
 });
 await check('f601_ocr_ipc_restrito_e_original',async()=>{
  const before=['por','eng'].map(x=>fixture(x).bytes);
  for(const bad of [{version:1,fixture:'por',language:'por',path:'C:/pessoal.png'},{version:1,fixture:'../eng',language:'eng'},{version:1,fixture:'eng',language:'--help'},{version:1,fixture:'eng',language:'eng',bytes:[1,2]}]){
   assert.equal((await run('window.marcialReader.ocrRun('+JSON.stringify(bad)+')')).ok,false);
  }
  assert.equal((await run("window.marcialReader.ocrPreview('C:/pessoal.png')")).ok,false);
  assert.deepEqual(['por','eng'].map(x=>fixture(x).bytes),before);
 });
}
module.exports={runPhase6Checks};
