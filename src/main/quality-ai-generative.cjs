'use strict';
async function runGenerativeChecks({run,check,expect,click,present,advClose}){
 const el=id=>'document.querySelector("[data-testid='+id+']")';
 const includes=(id,s)=>el(id)+'?.textContent.includes('+JSON.stringify(s)+')';
 const select=async id=>run("(()=>{const e="+el('ai-gen-select')+";Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,"+JSON.stringify(id)+");e.dispatchEvent(new Event('change',{bubbles:true}));})()");
 try{
  await advClose();await run("Array.from(document.querySelectorAll('.ribbon-tabs button')).find(e=>e.textContent==='Ferramentas').click()");await click('ai-open');
  await check('f803a_modelo_preparado',async()=>{await expect(includes('ai-gen-available','Modelo generativo preparado'),true);await expect(el('ai-gen-run')+'.disabled',true);});
  await check('f803a_geracao_pdf',async()=>{await select('oxygen');await click('ai-gen-run');await expect(el('ai-gen-result')+'?.textContent.toLowerCase().includes("oxigênio")',true,2200);await expect(includes('ai-gen-result','Página 1'),true);});
  await check('f803a_geracao_epub',async()=>{await select('map');await expect(el('ai-gen-result')+'===null',true);await click('ai-gen-run');await expect(includes('ai-gen-result','mapa mental'),true,2200);await expect(includes('ai-gen-result','Capítulo 2'),true);});
  await check('f803a_escopo_e_limpeza',async()=>{await expect("window.marcialReader.aiGenRun({version:1,id:'oxygen',prompt:'arbitrario'}).then(r=>r.ok)",false);await click('ai-gen-clear');await expect(el('ai-gen-result')+'===null',true);await expect(el('ai-gen-run')+'.disabled',true);});
 }finally{if(await run(present('ai-dialog')))await click('ai-close');await advClose();}
}
module.exports={runGenerativeChecks};
