'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
async function runSignatureValidationChecks({run,check,expect,click,present,dialog,tempProfile,advClose}){
 const save=dialog.showSaveDialog,file=path.join(tempProfile,'f703b-report.json');
 const text=(k,s)=>"document.querySelector('[data-testid=verify-field-"+k+"]')?.textContent.includes("+JSON.stringify(s)+")";
 const status=s=>"document.querySelector('[data-testid=verify-status]')?.textContent.includes("+JSON.stringify(s)+")";
 async function select(sample){await run("(()=>{const e=document.querySelector('[data-testid=verify-sample]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,"+JSON.stringify(sample)+");e.dispatchEvent(new Event('change',{bubbles:true}));})()");await click('verify-submit');await expect(status('Verificação concluída'),true);}
 try{
  await advClose();await run("Array.from(document.querySelectorAll('.ribbon-tabs button')).find(e=>e.textContent==='Ferramentas').click()");await click('verify-sign-open');await expect(present('signature-validation-dialog'),true);
  await check('f703b_visual_sem_assinatura',async()=>{await select('visual');await expect(text('overall','Sem assinatura digital'),true);});
  await check('f703b_integridade_e_confianca_separadas',async()=>{await select('self');await expect(text('integrity','Íntegra'),true);await expect(text('trust','Emissor não confiável'),true);await expect(text('revocation','Inconclusiva offline'),true);await expect(text('pades','Conformidade não demonstrada'),true);});
  await check('f703b_adulteracao',async()=>{await select('tampered');await expect(text('overall','Integridade inválida'),true);});
  await check('f703b_expirado',async()=>{await select('expired');await expect(text('validity','Expirado'),true);await expect(text('integrity','Íntegra'),true);});
  await check('f703b_cadeia_e_lcr',async()=>{await select('issued');await expect(text('trust','raiz fictícia'),true);await expect(text('revocation','Não listado'),true);await select('revoked');await expect(text('revocation','Revogado'),true);await expect(text('overall','Certificado revogado'),true);});
  await check('f703b_relatorio_exclusivo_e_cancelamento',async()=>{dialog.showSaveDialog=async()=>({canceled:true});await click('verify-save');await expect(status('cancelado'),true);assert.equal(fs.existsSync(file),false);dialog.showSaveDialog=async()=>({canceled:false,filePath:file});await click('verify-save');await expect(status('Relatório salvo'),true);const before=fs.readFileSync(file);assert.equal(JSON.parse(before).overall,'revoked-reference');await click('verify-save');await expect(status('inconclusivo'),true);assert.deepEqual(fs.readFileSync(file),before);});
 }finally{dialog.showSaveDialog=save;if(await run(present('signature-validation-dialog')))await click('verify-close');await advClose();}
}
module.exports={runSignatureValidationChecks};
