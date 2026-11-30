'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
async function runIndexChecks({run,check,expect,click,present,advClose,dialog}){
 const el=id=>'document.querySelector("[data-testid='+id+']")',has=(id,s)=>el(id)+'?.textContent.toLowerCase().includes('+JSON.stringify(s.toLowerCase())+')';
 const type=async v=>run("(()=>{const e="+el('ai-index-query')+";Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,"+JSON.stringify(v)+");e.dispatchEvent(new Event('input',{bubbles:true}));})()");
 const old=dialog.showOpenDialog,fixture=n=>path.join(__dirname,'../../resources/fixtures',n);
 const names=['estudo_A.pdf','estudo_B.pdf','MarcialReader_teste_epub3.epub','estudo_impressao_bloqueada.pdf'],files=names.map(fixture),before=files.map(f=>fs.readFileSync(f));
 const openAi=async()=>{await run("Array.from(document.querySelectorAll('.ribbon-tabs button')).find(e=>e.textContent==='Ferramentas').click()");await click('ai-open');};
 try{
  await advClose();
  await check('f805_sem_consentimento',async()=>{await openAi();await expect(present('ai-index-empty'),true);await expect(el('ai-index-add')+'.disabled',true);await expect(has('ai-index-external','desativado e indisponível'),true);await click('ai-close');});
  await check('f805_documentos_reais_protecao',async()=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:files});await click('quick-open');await expect("document.querySelectorAll('.tab-pair').length",4,2200);await openAi();await expect(el('ai-index-consent-3')+'.disabled',true);await expect(el('ai-index-add')+'.disabled',true);await expect(el('ai-index-consent-0')+'.checked',false);});
  await check('f805_indexacao_multiplos',async()=>{await click('ai-index-consent-0');await click('ai-index-consent-1');await click('ai-index-consent-2');await click('ai-index-add');await expect(has('ai-index-count','3 documento(s) indexado(s)'),true,2200);await expect(el('ai-index-search')+'.disabled',true);await click('ai-index-scope-0');await click('ai-index-scope-1');await type('termo comum');await click('ai-index-search');await expect(has('ai-index-results','estudo_A.pdf'),true);await expect(has('ai-index-results','estudo_B.pdf'),true);await expect(has('ai-index-results','Página 2'),true);});
  await check('f805_escopo_epub_ausencia',async()=>{await click('ai-index-scope-0');await click('ai-index-scope-1');await expect(present('ai-index-results'),false);await click('ai-index-scope-2');await type('capítulo');await click('ai-index-search');await expect(has('ai-index-results','Seção EPUB'),true);await expect(has('ai-index-results','estudo_A.pdf'),false);await type('zzzzinexistentezzzz');await click('ai-index-search');await expect(has('ai-index-status','Nenhum trecho encontrado'),true);});
  await check('f805_revogacao_exclusao',async()=>{await click('ai-index-remove-0');await expect(has('ai-index-count','2 documento(s)'),true);await expect(el('ai-index-consent-0')+'.checked',false);await expect(present('ai-index-results'),false);await click('ai-index-clear');await expect(has('ai-index-count','0 documento(s)'),true);await expect(el('ai-index-search')+'.disabled',true);});
  await check('f805_sessao_temporaria_originais',async()=>{await click('ai-index-consent-0');await click('ai-index-add');await expect(has('ai-index-count','1 documento(s)'),true,2200);await click('ai-close');await openAi();await expect(has('ai-index-count','0 documento(s)'),true);await expect(el('ai-index-consent-0')+'.checked',false);assert.deepEqual(files.map(f=>fs.readFileSync(f)),before);});
 }finally{dialog.showOpenDialog=old;if(await run(present('ai-dialog')))await click('ai-close');await advClose();}
}
module.exports={runIndexChecks};
