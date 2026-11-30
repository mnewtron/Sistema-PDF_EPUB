'use strict';
async function runSemanticChecks({run,check,expect,click,present,advClose}){
 const el=id=>'document.querySelector("[data-testid='+id+']")';
 const includes=(id,s)=>el(id)+'?.textContent.includes('+JSON.stringify(s)+')';
 const type=async q=>run("(()=>{const e="+el('ai-query')+";Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,"+JSON.stringify(q)+");e.dispatchEvent(new Event('input',{bubbles:true}));})()");
 const mode=async m=>run("(()=>{const e="+el('ai-mode')+";Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,"+JSON.stringify(m)+");e.dispatchEvent(new Event('change',{bubbles:true}));})()");
 const query=async(q,ref)=>{await type(q);await click('ai-search');await expect(includes('ai-status',ref?'Trechos encontrados':'Nenhum trecho encontrado'),true,1400);if(ref){await expect(includes('ai-results',ref),true);await expect(includes('ai-metrics','384 dimensões'),true);}};
 try{
  await advClose();await run("Array.from(document.querySelectorAll('.ribbon-tabs button')).find(e=>e.textContent==='Ferramentas').click()");await click('ai-open');
  await check('f802_motor_disponivel',async()=>{await expect(includes('ai-semantic-status','Motor semântico preparado'),true);await mode('semantic');await expect(el('ai-search')+'.disabled',true);});
  await check('f802_parafrase_pdf',async()=>{await click('ai-scope-pdf-demo');await click('ai-scope-epub-demo');await query('Como organismos vegetais convertem energia solar em nutrientes?','Página 1');await expect(includes('ai-results','fotossíntese'),true);});
  await check('f802_parafrase_epub',async()=>{await query('memorizar em dias diferentes','Capítulo 1');await expect(includes('ai-results','revisão espaçada'),true);});
  await check('f802_ausencia_e_escopo',async()=>{await query('receita de bolo de chocolate',null);await click('ai-scope-pdf-demo');await query('Como organismos vegetais convertem energia solar em nutrientes?',null);});
  await check('f802_retorno_lexical_e_ipc',async()=>{await mode('lexical');await expect(el('ai-results')+'===null',true);await type('revisão');await click('ai-search');await expect(includes('ai-results','Capítulo 1'),true);await expect("window.marcialReader.aiSemanticSearch({version:1,query:'água',scope:['arbitrario']}).then(r=>r.ok)",false);await click('ai-clear');await expect(el('ai-query')+'.value','');});
 }finally{if(await run(present('ai-dialog')))await click('ai-close');await advClose();}
}
module.exports={runSemanticChecks};
