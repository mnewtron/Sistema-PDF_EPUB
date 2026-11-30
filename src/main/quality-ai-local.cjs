'use strict';
async function runAiChecks({run,check,expect,click,present,advClose}){
 const el=id=>'document.querySelector("[data-testid='+id+']")';
 const includes=(id,s)=>el(id)+'?.textContent.includes('+JSON.stringify(s)+')';
 async function type(q){await run("(()=>{const e="+el('ai-query')+";Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,"+JSON.stringify(q)+");e.dispatchEvent(new Event('input',{bubbles:true}));})()");}
 try{
  await advClose();await run("Array.from(document.querySelectorAll('.ribbon-tabs button')).find(e=>e.textContent==='Ferramentas').click()");await click('ai-open');
  await check('f801_diagnostico_local',async()=>{await expect(includes('ai-diagnostic','CPU lógica'),true);await expect(includes('ai-diagnostic','Provedor externo desabilitado'),true);await expect(el('ai-search')+'.disabled',true);});
  await check('f801_referencia_e_acentuacao',async()=>{await click('ai-scope-pdf-demo');await type('fotossintese');await click('ai-search');await expect(includes('ai-results','Página 1'),true);await expect(includes('ai-results','fotossíntese'),true);});
  await check('f801_ausencia_e_escopo',async()=>{await click('ai-scope-pdf-demo');await click('ai-scope-epub-demo');await expect(el('ai-results')+'===null',true);await click('ai-search');await expect(includes('ai-status','Nenhum trecho encontrado'),true);await expect(includes('ai-results','fotossíntese'),false);});
  await check('f801_limpeza_e_ipc',async()=>{await click('ai-clear');await expect(el('ai-query')+'.value','');await expect(el('ai-search')+'.disabled',true);await expect("window.marcialReader.aiSearch({version:1,query:'água',scope:['arbitrario']}).then(r=>r.ok)",false);await click('ai-close');await expect(present('ai-dialog'),false);await click('ai-open');await expect(el('ai-query')+'.value','');await expect(el('ai-search')+'.disabled',true);});
 }finally{if(await run(present('ai-dialog')))await click('ai-close');await advClose();}
}
module.exports={runAiChecks};
