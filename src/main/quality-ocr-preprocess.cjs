'use strict';
const assert=require('node:assert/strict');
const {source}=require('./ocr-preprocess.cjs');
async function runOcrPreprocessChecks({run,check,expect,click,present}){
 const open=async()=>{
  await expect(present('shell'),true);
  if(!(await run("!!document.querySelector('.ribbon-tabs')")))await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'F8',bubbles:true}))");
  await expect("!!document.querySelector('.ribbon-tabs')",true);
  await run("Array.from(document.querySelectorAll('.ribbon-tabs button')).find(e=>e.textContent==='Ferramentas').click()");
  await click('ocr-prep-open');await expect(present('ocr-prep-dialog'),true);await expect(present('prep-preview'),true,300);
 };
 const close=async()=>{if(await run(present('ocr-prep-dialog'))){await click('prep-close');await expect(present('ocr-prep-dialog'),false);}};
 const select=async(id,value)=>{await run("(()=>{const x=document.querySelector('[data-testid="+id+"]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(x,"+JSON.stringify(value)+");x.dispatchEvent(new Event('change',{bubbles:true}));})()");await expect("document.querySelector('[data-testid="+id+"]').value",value);await expect(present('prep-preview'),true,250);};
 const score=async()=>Number((await run("document.querySelector('[data-testid=prep-score]').textContent")).match(/([\d,.]+)%/)[1].replace(',','.'));
 const recognize=async()=>{await expect("!document.querySelector('[data-testid=prep-run]').disabled",true,250);await click('prep-run');await expect(present('prep-result'),true,1800);};
 const original=()=>run("document.querySelector('[data-testid=prep-original]').src");
 const processed=()=>run("document.querySelector('[data-testid=prep-processed]').src");
 await check('f603_previa_filtros_e_inclinacao',async()=>{
  const before=source('cadastro').bytes;
  try{await open();assert.notEqual(await original(),await processed());await expect("document.querySelector('[data-testid=prep-angle]').textContent.includes('6°')",true);
   await click('prep-reset');await expect("document.querySelector('[data-testid=prep-angle]')?.textContent.includes('0°')",true);assert.equal(await original(),await processed());
   await click('prep-recommended');await expect("document.querySelector('[data-testid=prep-angle]')?.textContent.includes('6°')",true);await recognize();assert.ok(await score()>=95);
   await expect("document.querySelector('[data-testid=prep-text]').value.includes('Cadastro demonstrativo')",true);
   assert.deepEqual(source('cadastro').bytes,before);
  }finally{await close();}
 });
 await check('f603_rotacao_e_texto_ingles',async()=>{
  try{await open();await select('prep-fixture','rotated');await expect("document.querySelector('[data-testid=prep-rotation]').value",'90');
   await expect("document.querySelector('[data-testid=prep-angle]').textContent.includes('1200 × 760')",true);
   await recognize();assert.ok(await score()>=95);await expect("document.querySelector('[data-testid=prep-text]').value.includes('Rotate before recognition')",true);
  }finally{await close();}
 });
 await check('f603_colunas_em_ordem',async()=>{
  try{await open();await select('prep-fixture','columns');await recognize();assert.ok(await score()>=95);
   await expect("document.querySelector('[data-testid=prep-columns]').children.length",2);
   const t=await run("document.querySelector('[data-testid=prep-text]').value");assert.ok(t.indexOf('First column')>=0&&t.indexOf('Second column')>t.indexOf('First column'));
  }finally{await close();}
 });
 await check('f603_tabela_oito_celulas_e_ipc',async()=>{
  const before=source('table').bytes;
  try{await open();await select('prep-fixture','table');await recognize();assert.ok(await score()>=95);
   await expect("Array.from(document.querySelectorAll('[data-testid=prep-table] td')).map(x=>x.textContent).join('|')",'Item|Value|Books|12|Pages|48|Notes|5');
   const base={version:1,fixture:'table',language:'eng',layout:'table',rotation:0,noise:false,contrast:false,deskew:false,threshold:false};
   for(const bad of [{...base,path:'C:/pessoal.pdf'},{...base,bytes:[1]},{...base,fixture:'../../pessoal'}])assert.equal((await run('window.marcialReader.ocrPrepRun('+JSON.stringify(bad)+')')).ok,false);
   assert.deepEqual(source('table').bytes,before);
  }finally{await close();}
 });
}
module.exports={runOcrPreprocessChecks};
