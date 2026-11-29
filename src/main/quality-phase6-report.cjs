'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const {round}=require('./quality-model.cjs');
const FIXTURES=['ocr/por.png','ocr/eng.png','ocr/digitalizado_demo.pdf','ocr/preprocess/cadastro.pgm.gz','ocr/preprocess/rotated.pgm.gz','ocr/preprocess/columns.pgm.gz','ocr/preprocess/table.pgm.gz','estudo_busca.pdf','estudo_impressao_bloqueada.pdf','office/estudo.docx','office/estudo.xlsx','office/estudo.pptx','office/estudo.html','MarcialReader_teste_epub2.epub','MarcialReader_teste_epub3.epub','editor_lab_epub.epub','epub_conteudo_ativo_teste.epub'];
const OUTPUTS=['f602-pesquisavel.pdf','f604-report.txt','f604-output.pdf','convert.txt','convert.png','pdf-to-docx.docx','pdf-to-xlsx.xlsx','pdf-to-pptx.pptx','from-docx.pdf','from-xlsx.pdf','from-pptx.pdf','from-html.pdf','f605c-book.epub','f605c-epub2.pdf','f605c-epub3.pdf','f605c-archive.pdf'];
const EXPECTED={f601:5,f602:4,f603:4,f604:5,f605a:5,f605b:8,f605c:4};
const digest=b=>createHash('sha256').update(b).digest('hex');
function stamp(root,name){
 const real=path.resolve(root,name),rel=path.relative(root,real);
 if(rel.startsWith('..'+path.sep)||rel==='..'||path.isAbsolute(rel))throw Error('Caminho de evidência inválido.');
 const s=fs.lstatSync(real);if(!s.isFile()||s.isSymbolicLink()||s.size<1||s.size>128*1024*1024)throw Error('Artefato de qualidade inválido.');
 return {name,bytes:s.size,sha256:digest(fs.readFileSync(real))};
}
function fixtureSnapshot(root){return FIXTURES.map(n=>stamp(root,n));}
function unchanged(root,before){try{return JSON.stringify(before)===JSON.stringify(fixtureSnapshot(root));}catch{return false;}}
function outputSnapshot(profile){
 const dirs=fs.readdirSync(profile,{withFileTypes:true}).filter(e=>e.name.startsWith('MarcialReader_paginas_')&&e.isDirectory()&&!e.isSymbolicLink());
 if(dirs.length!==1)throw Error('Lote JPEG único esperado.');
 const jpeg=['pagina-000001.jpg','pagina-000002.jpg'].map(n=>dirs[0].name+'/'+n);
 return [...OUTPUTS,...jpeg].map(n=>stamp(profile,n));
}
function stepsComplete(steps){
 if(!Array.isArray(steps)||steps.length!==35||new Set(steps.map(s=>s.id)).size!==35||steps.some(s=>s.pass!==true||!Number.isFinite(s.ms)||s.ms<0))return false;
 return Object.entries(EXPECTED).every(([prefix,count])=>steps.filter(s=>s.id.startsWith(prefix+'_')).length===count);
}
function pdfaEvidence(profile){
 const name='f605c-archive.pdf',entry=stamp(profile,name);
 if(entry.bytes>1024*1024)throw Error('Amostra PDF/A acima de 1 MiB.');
 const bytes=fs.readFileSync(path.join(profile,name));
 if(digest(bytes)!==entry.sha256||!bytes.subarray(0,8).toString().startsWith('%PDF-'))throw Error('Amostra PDF/A inválida.');
 return {...entry,profile:'2b',base64:bytes.toString('base64'),independentValidation:'PENDING'};
}
async function runPhase6Quality({report,fixtures,profile,run,expect,click,present,dialog,closeAll,open,selectValue,inputValue,page,memory,progress,sleep,quick}){
 const phase=report.phase6;
 const oldOpen=dialog.showOpenDialog,oldSave=dialog.showSaveDialog;
 const testExpect=(code,wanted,attempts=160)=>expect(code,wanted,attempts*50);
 async function check(id,fn){
  const t=performance.now();
  try{await fn();phase.steps.push({id,pass:true,ms:round(performance.now()-t)});progress('fase6 '+id+' OK');}
  catch(e){phase.steps.push({id,pass:false,ms:round(performance.now()-t),error:String(e.message).slice(0,240)});throw e;}
 }
 const advClose=closeAll,advOpen=paths=>open(paths,paths.some(p=>p.endsWith('digitalizado_demo.pdf')||p.endsWith('f605c-archive.pdf'))),
  chooseLayout=v=>selectValue('pdf-layout',v),
  setPage=page,activePage=async n=>{await expect("document.querySelector('[data-testid=pdf-page]')?.value",String(n));await expect("document.querySelector('[data-testid=pdf-paper]')?.dataset.renderPage",String(n));await expect("document.querySelector('[data-testid=pdf-paper]')?.dataset.ready",'true');},
  setSearch=q=>inputValue('search-query',q),searchCount=async n=>{await click('search-submit');await expect("document.querySelector('[data-testid=search-status]')?.textContent.startsWith('"+n+" ocorrência(s)')",true);};
 const args={run,check,expect:testExpect,click,present,dialog,tempProfile:profile,advOpen,advClose,chooseLayout,setPage,activePage,setSearch,searchCount};
 try{
  await closeAll();await memory('phase6_before_ocr');
  const status=await run('window.marcialReader.ocrStatus()');assert.equal(status.ok,true,JSON.stringify(status));assert.deepEqual(status.value.languages,['por','eng']);phase.ocrRuntime=status.value;
  for(const [fixture,language] of [['por','por'],['eng','eng'],['por','por+eng']]){
   const job={version:1,fixture,language};const r=await run('window.marcialReader.ocrRun('+JSON.stringify(job)+')');assert.equal(r.ok,true,JSON.stringify(r));const v=r.value;
   assert.ok(Number.isFinite(v.accuracy)&&v.accuracy>=95&&v.accuracy<=100);assert.ok(Number.isFinite(v.elapsedMs)&&v.elapsedMs>=0);assert.equal(v.originalPreserved,true);
   phase.ocrSamples.push({fixture,language,accuracy:v.accuracy,elapsedMs:v.elapsedMs,originalPreserved:v.originalPreserved});
  }
  await require('./quality-phase6.cjs').runPhase6Checks(args);
  await require('./quality-ocr-pdf.cjs').runOcrPdfChecks(args);
  await require('./quality-ocr-preprocess.cjs').runOcrPreprocessChecks(args);
  await require('./quality-ocr-batch.cjs').runOcrBatchChecks(args);
  await memory('phase6_after_ocr');
  await require('./quality-pdf-conversion.cjs').runConversionChecks(args);
  await require('./quality-office.cjs').runOfficeChecks(args);
  await require('./quality-archive.cjs').runArchiveChecks(args);
  await memory('phase6_after_conversion');
  await closeAll();await sleep(quick?1000:5000);await memory('phase6_closed');
  phase.outputs=outputSnapshot(profile);phase.pdfa=pdfaEvidence(profile);
  phase.originalsUnchanged=unchanged(fixtures,phase.fixtures);
  phase.complete=stepsComplete(phase.steps)&&phase.outputs.length===18&&phase.originalsUnchanged&&phase.ocrSamples.length===3;
  if(!phase.complete)throw Error('Coleta F6 incompleta.');
 }finally{dialog.showOpenDialog=oldOpen;dialog.showSaveDialog=oldSave;phase.originalsUnchanged=unchanged(fixtures,phase.fixtures);}
}
module.exports={FIXTURES,OUTPUTS,EXPECTED,stamp,fixtureSnapshot,unchanged,outputSnapshot,stepsComplete,pdfaEvidence,runPhase6Quality};
