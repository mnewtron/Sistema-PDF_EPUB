'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
async function runSignatureChecks({run,check,expect,click,present,dialog,tempProfile,advClose}){
 const save=dialog.showSaveDialog,open=dialog.showOpenDialog;
 const visual=path.join(tempProfile,'f703a-visual.pdf'),digital=path.join(tempProfile,'f703a-digital.pdf');
 const source=path.join(__dirname,'../../resources/fixtures/estudo_busca.pdf'),original=fs.readFileSync(source);
 const status=s=>"document.querySelector('[data-testid=sign-status]')?.textContent.includes("+JSON.stringify(s)+")";
 const text=s=>"document.querySelector('[data-testid=pdf-text]')?.textContent.includes("+JSON.stringify(s)+")";
 async function show(){await run("Array.from(document.querySelectorAll('.ribbon-tabs button')).find(e=>e.textContent==='Ferramentas').click()");await click('sign-open');await expect(present('signature-dialog'),true);}
 async function confirm(){await click('sign-confirm');await expect("document.querySelector('[data-testid=sign-submit]').disabled",false);await click('sign-submit');}
 async function read(file,label){await advClose();dialog.showOpenDialog=async()=>({canceled:false,filePaths:[file]});await click('quick-open');await expect("document.querySelector('[data-testid=pdf-paper]')?.dataset.ready",'true');await expect(text(label),true);}
 try{
  await advClose();
  await check('f703a_confirmacao_cancelamento',async()=>{await show();await expect("document.querySelector('[data-testid=sign-submit]').disabled",true);dialog.showSaveDialog=async()=>({canceled:true});await confirm();await expect(status('cancelado'),true);assert.equal(fs.existsSync(visual),false);await click('sign-close');});
  await check('f703a_visual_sem_cms',async()=>{await show();await expect("document.querySelector('[data-testid=sign-explanation]').textContent.includes('não comprova')",true);dialog.showSaveDialog=async()=>({canceled:false,filePath:visual});await confirm();await expect(status('Cópia de demonstração salva'),true);assert.equal(fs.readFileSync(visual).includes('/ByteRange'),false);await click('sign-close');await read(visual,'ASSINATURA VISUAL FICTICIA');await advClose();});
  await check('f703a_digital_cms_pdfjs',async()=>{await show();await click('sign-digital');await expect("document.querySelector('[data-testid=sign-explanation]').textContent.includes('não é ICP-Brasil')",true);dialog.showSaveDialog=async()=>({canceled:false,filePath:digital});await confirm();await expect(status('Cópia de demonstração salva'),true);const b=fs.readFileSync(digital);assert.ok(b.includes('/adbe.pkcs7.detached'));assert.ok(b.includes('/ByteRange'));await click('sign-close');await read(digital,'ASSINATURA DIGITAL FICTICIA');await advClose();});
  await check('f703a_sobrescrita_e_original',async()=>{const before=fs.readFileSync(visual);await show();dialog.showSaveDialog=async()=>({canceled:false,filePath:visual});await confirm();await expect(status('Não foi possível'),true);assert.deepEqual(fs.readFileSync(visual),before);assert.deepEqual(fs.readFileSync(source),original);await click('sign-close');});
 }finally{dialog.showSaveDialog=save;dialog.showOpenDialog=open;if(await run(present('signature-dialog')))await click('sign-close');await advClose();}
}
module.exports={runSignatureChecks};
