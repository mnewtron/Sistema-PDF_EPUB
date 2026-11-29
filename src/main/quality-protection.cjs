'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
async function runProtectionChecks({run,check,expect,click,present,dialog,tempProfile,advClose}){
 const save=dialog.showSaveDialog,open=dialog.showOpenDialog;
 const file=path.join(tempProfile,'f701b-encrypted.pdf');
 const source=path.join(__dirname,'../../resources/fixtures/estudo_busca.pdf'),original=fs.readFileSync(source);
 async function show(){await run("Array.from(document.querySelectorAll('.ribbon-tabs button')).find(e=>e.textContent==='Ferramentas').click()");await click('protect-open');await expect(present('protection-dialog'),true);}
 async function fill(){await run("(()=>{for(const [k,v] of Object.entries({userPassword:'MarcialDemo2026',userConfirmation:'MarcialDemo2026',ownerPassword:'MarcialOwner2026',ownerConfirmation:'MarcialOwner2026'})){document.querySelector('[data-testid=protect-'+k+']').value=v;}})()");}
 const status=s=>"document.querySelector('[data-testid=protect-status]')?.textContent.includes("+JSON.stringify(s)+")";
 try{
  await advClose();
  await check('f701b_cancelamento_sem_saida',async()=>{await show();await fill();dialog.showSaveDialog=async()=>({canceled:true});await click('protect-submit');await expect(status('cancelado'),true);assert.equal(fs.existsSync(file),false);await expect("document.querySelector('[data-testid=protect-userPassword]').value",'');await click('protect-close');});
  await check('f701b_criptografia_e_original',async()=>{await show();await fill();dialog.showSaveDialog=async()=>({canceled:false,filePath:file});await click('protect-submit');await expect(status('Cópia protegida salva'),true);assert.ok(fs.readFileSync(file).subarray(0,8).equals(Buffer.from('%PDF-2.0')));assert.deepEqual(fs.readFileSync(source),original);await click('protect-close');});
  await check('f701b_sobrescrita_bloqueada',async()=>{const before=fs.readFileSync(file);await show();await fill();await click('protect-submit');await expect(status('Não foi possível salvar'),true);assert.deepEqual(fs.readFileSync(file),before);await click('protect-close');});
  await check('f701b_pdfjs_abre_saida_com_senha',async()=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[file]});await click('quick-open');await expect(present('pdf-password-dialog'),true);await run("document.querySelector('[data-testid=pdf-password-input]').value='MarcialDemo2026'");await click('pdf-password-submit');await expect(present('pdf-password-dialog'),false);await expect("document.querySelector('[data-testid=pdf-paper]')?.dataset.ready",'true');await expect("document.querySelector('[data-testid=pdf-protection-status]')?.textContent.includes('somente leitura por senha')",true);await advClose();});
 }finally{dialog.showSaveDialog=save;dialog.showOpenDialog=open;if(await run(present('protection-dialog')))await click('protect-close');await advClose();}
}
module.exports={runProtectionChecks};
