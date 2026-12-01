'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
async function runEvidenceChecks({run,check,expect,click,present,advClose,dialog}){
 const el=id=>'document.querySelector("[data-testid='+id+']")',has=(id,s)=>el(id)+'?.textContent.includes('+JSON.stringify(s)+')';
 const type=async v=>run("(()=>{const e="+el('ai-index-query')+";Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,"+JSON.stringify(v)+");e.dispatchEvent(new Event('input',{bubbles:true}));})()");
 const old=dialog.showOpenDialog,files=['estudo_A.pdf','estudo_B.pdf','MarcialReader_teste_epub3.epub','estudo_impressao_bloqueada.pdf'].map(n=>path.join(__dirname,'../../resources/fixtures',n));
 const hashes=()=>files.map(f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')),before=hashes();
 const openAi=async()=>{await run("Array.from(document.querySelectorAll('.ribbon-tabs button')).find(e=>e.textContent==='Ferramentas').click()");await click('ai-open');await expect(present('ai-dialog'),true);};
 const answer=async()=>{await click('ai-evidence-consent');await click('ai-evidence-run');await expect(present('ai-evidence-results'),true);};
 try{
  await advClose();
  await check('f1004_sem_consentimento_e_pdf_protegido',async()=>{
   dialog.showOpenDialog=async()=>({canceled:false,filePaths:files});await click('quick-open');await expect("document.querySelectorAll('.tab-pair').length",4,2200);await expect("!document.querySelector('.open-notice[role=status]')",true,2200);
   await openAi();await expect(el('ai-index-consent-3')+'.disabled',true);await expect(el('ai-evidence-run')+'.disabled',true);await expect(has('ai-index-count','0 documento(s)'),true);
   for(let j=0;j<3;j++)await click('ai-index-consent-'+j);
   await click('ai-index-add');await expect(has('ai-index-count','3 documento(s)'),true,2200);await expect(el('ai-evidence-run')+'.disabled',true);
  });
  await check('f1004_citacoes_pdf_e_escopo',async()=>{
   await click('ai-index-scope-0');await click('ai-index-scope-1');await type('termo comum');await expect(el('ai-evidence-run')+'.disabled',true);await answer();
   await expect(has('ai-evidence-results','estudo_A.pdf'),true);await expect(has('ai-evidence-results','estudo_B.pdf'),true);await expect(has('ai-evidence-results','Página 2'),true);await expect(has('ai-evidence-results','Seção EPUB'),false);
   assert.equal(await run("document.querySelectorAll('[data-testid=ai-evidence-results] blockquote').length"),2);
   await expect(el('ai-evidence-run')+'.disabled',true);
  });
  await check('f1004_epub_e_consentimento_renovado',async()=>{
   await click('ai-evidence-consent');await click('ai-index-scope-0');await expect(present('ai-evidence-results'),false);await expect(el('ai-evidence-consent')+'.checked',false);
   await click('ai-index-scope-1');await click('ai-index-scope-2');await type('capítulo');await answer();
   await expect(has('ai-evidence-results','Seção EPUB'),true);await expect(has('ai-evidence-results','estudo_A.pdf'),false);
   await click('ai-evidence-consent');await type('zzzzinexistentezzzz');await expect(el('ai-evidence-consent')+'.checked',false);await answer();await expect(has('ai-evidence-results','Sem evidência suficiente'),true);assert.equal(await run("document.querySelectorAll('[data-testid=ai-evidence-results] blockquote').length"),0);
  });
  await check('f1004_revogacao_limpeza_e_originais',async()=>{
   await type('capítulo');await answer();await click('ai-index-remove-2');await expect(present('ai-evidence-results'),false);await expect(el('ai-evidence-run')+'.disabled',true);
   await click('ai-index-clear');await expect(has('ai-index-count','0 documento(s)'),true);await click('ai-close');await openAi();await expect(has('ai-index-count','0 documento(s)'),true);await expect(el('ai-evidence-consent')+'.checked',false);assert.deepEqual(hashes(),before);
  });
  await check('f1004_ipc_modelos_rejeita_documento_arbitrario',async()=>{
   await expect("window.marcialReader.aiGenRun({version:1,id:'oxygen',text:'texto pessoal'}).then(r=>r.ok)",false);
   await expect("window.marcialReader.aiStudyRun({version:1,row:0,mode:'qa',query:'agua',document:'arbitrario'}).then(r=>r.ok)",false);
   await expect("window.marcialReader.aiSemanticSearch({version:1,scope:['pdf'],query:'agua',text:'documento arbitrario'}).then(r=>r.ok)",false);
   await expect("window.marcialReader.aiMaterialRun({version:1,row:0,kind:'flashcards',path:'arbitrario'}).then(r=>r.ok)",false);
  });
 }finally{dialog.showOpenDialog=old;if(await run(present('ai-dialog')))await click('ai-close');await advClose();}
}
module.exports={runEvidenceChecks};
