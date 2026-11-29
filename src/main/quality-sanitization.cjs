'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
async function runSanitizationChecks({run,check,expect,click,present,dialog,tempProfile,advClose}){
 const save=dialog.showSaveDialog,open=dialog.showOpenDialog;
 const clean=path.join(tempProfile,'f702-clean.pdf'),redacted=path.join(tempProfile,'f702-redacted.pdf');
 const sources=['sanitizacao_demo.pdf','assinatura_marcador_demo.pdf'].map(n=>path.join(__dirname,'../../resources/fixtures/security',n)),original=sources.map(n=>fs.readFileSync(n));
 const status=s=>"document.querySelector('[data-testid=sanitize-status]')?.textContent.includes("+JSON.stringify(s)+")";
 const text=s=>"document.querySelector('[data-testid=pdf-text]')?.textContent.includes("+JSON.stringify(s)+")";
 const select=(id,value)=>run("(()=>{const e=document.querySelector('[data-testid="+id+"]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,"+JSON.stringify(value)+");e.dispatchEvent(new Event('change',{bubbles:true}));})()");
 async function show(){await run("Array.from(document.querySelectorAll('.ribbon-tabs button')).find(e=>e.textContent==='Ferramentas').click()");await click('sanitize-open');await expect(present('sanitization-dialog'),true);}
 async function confirm(){await click('sanitize-confirm');await expect("document.querySelector('[data-testid=sanitize-submit]').disabled",false);await click('sanitize-submit');}
 async function read(file){await advClose();dialog.showOpenDialog=async()=>({canceled:false,filePaths:[file]});await click('quick-open');await expect("document.querySelector('[data-testid=pdf-paper]')?.dataset.ready",'true');await expect(text('Informação pública'),true);}
 try{
  await advClose();
  await check('f702_confirmacao_cancelamento',async()=>{await show();await expect("document.querySelector('[data-testid=sanitize-submit]').disabled",true);dialog.showSaveDialog=async()=>({canceled:true});await confirm();await expect(status('cancelado'),true);assert.equal(fs.existsSync(clean),false);await click('sanitize-close');});
  await check('f702_sanitizacao_preserva_visivel',async()=>{await show();dialog.showSaveDialog=async()=>({canceled:false,filePath:clean});await confirm();await expect(status('Cópia verificada salva'),true);await click('sanitize-close');await read(clean);await expect(text('MR_SIGILO_P1_FICTICIO'),true);await expect(text('MR_OCULTO'),false);await advClose();});
  await check('f702_redacao_real_pdfjs',async()=>{await show();await select('sanitize-mode','redact');await click('sanitize-p1');await click('sanitize-p2');dialog.showSaveDialog=async()=>({canceled:false,filePath:redacted});await confirm();await expect(status('Cópia verificada salva'),true);await click('sanitize-close');await read(redacted);await expect(text('[TRECHO REMOVIDO]'),true);await expect(text('MR_SIGILO'),false);await expect(text('MR_OCULTO'),false);await click('pdf-next');await expect(text('página 2'),true);await expect(text('[TRECHO REMOVIDO]'),true);await expect(text('MR_SIGILO'),false);await advClose();const bytes=fs.readFileSync(redacted);for(const marker of ['MR_SIGILO','MR_OCULTO','/Annots','/EmbeddedFiles','/Metadata','/OpenAction','/Prev']){assert.equal(bytes.includes(marker),false);assert.equal(bytes.includes(Buffer.from(marker).toString('hex')),false);}});
  await check('f702_marcador_assinatura_bloqueado',async()=>{await show();await select('sanitize-sample','signed');let called=0;dialog.showSaveDialog=async()=>{called++;return {canceled:true};};await confirm();await expect(status('indicador de assinatura digital detectado'),true);assert.equal(called,0);await click('sanitize-close');});
  await check('f702_exclusividade_e_originais',async()=>{const before=fs.readFileSync(clean);await show();dialog.showSaveDialog=async()=>({canceled:false,filePath:clean});await confirm();await expect(status('Não foi possível'),true);assert.deepEqual(fs.readFileSync(clean),before);await click('sanitize-close');for(let i=0;i<sources.length;i++)assert.deepEqual(fs.readFileSync(sources[i]),original[i]);});
 }finally{dialog.showSaveDialog=save;dialog.showOpenDialog=open;if(await run(present('sanitization-dialog')))await click('sanitize-close');await advClose();}
}
module.exports={runSanitizationChecks};
