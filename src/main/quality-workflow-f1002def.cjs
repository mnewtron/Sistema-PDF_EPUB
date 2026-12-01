'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
async function runWorkflowChecks({run,check,expect,click,present,selectValue,orgInput,advOpen,advClose,dialog,tempProfile,fixtureA}){
 const originalOpen=dialog.showOpenDialog,originalSave=dialog.showSaveDialog;
 const t=id=>"document.querySelector('[data-testid="+id+"]')",value=id=>t(id)+"?.value",text=id=>t(id)+"?.textContent";
 const fill=(id,v)=>run("(()=>{const x="+t(id)+";const p=x.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(p,'value').set.call(x,"+JSON.stringify(v)+");x.dispatchEvent(new Event('input',{bubbles:true}));})()");
 const ribbon=async name=>run("Array.from(document.querySelectorAll('.ribbon-tabs button')).find(e=>e.textContent==="+JSON.stringify(name)+").click()");
 const fixtures=['editor_lab_texto.pdf','editor_lab_epub.epub','pipeline/estudo.pdf','pipeline/consulta.pdf','forms/acroform_demo.pdf'].map(n=>path.join(__dirname,'../../resources/fixtures',n));
 const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'),before=fixtures.map(hash);
 try{
  await advClose();await ribbon('Ferramentas');
  await check('f1002d_pdf_rascunho_e_fechamento',async()=>{
   await click('editor-lab-open');await click('editor-lab-preview');await expect(present('editor-lab-image'),true,640);
   await selectValue('editor-lab-selection','4');await fill('editor-lab-text','Status: F1002D');await expect(text('editor-lab-draft-state'),'Alterações pendentes');
   await selectValue('editor-lab-selection','3');await expect(value('editor-lab-text'),'Status: F1002D');
   await click('editor-lab-close');await expect(present('editor-lab-pending'),true);await click('editor-lab-keep');await expect(value('editor-lab-text'),'Status: F1002D');
   await click('editor-lab-close');await click('editor-lab-discard-close');await expect(present('editor-lab-dialog'),false);
  });
  await check('f1002d_epub_reordena_sumario_e_rascunho',async()=>{
   await click('epub-editor-open');await click('epub-editor-preview');await expect(text('epub-editor-status'),'Demonstração original carregada.',640);
   await click('epub-editor-move-down');await expect(text('epub-editor-order'),'Estudo → Introdução → Conclusão');
   await expect(text('epub-editor-draft-state'),'Alterações pendentes');
   await click('epub-editor-apply');await expect(text('epub-editor-status'),'EPUB conferido e preparado. Salve uma nova cópia.',640);
   await expect(text('epub-editor-chapter-0'),'Estudo');await expect(text('epub-editor-chapter-1'),'Introdução');
   await click('epub-editor-close');await expect(present('epub-editor-pending'),true);await click('epub-editor-keep');
   const output=path.join(tempProfile,'f1002d-epub.epub');dialog.showSaveDialog=async()=>({canceled:false,filePath:output});await click('epub-editor-save');
   await expect(text('epub-editor-status'),'Cópia EPUB salva: f1002d-epub.epub');assert.ok(fs.statSync(output).size>100);
   await click('epub-editor-close');await expect(present('epub-editor-dialog'),false);
  });
  await check('f1002e_organizador_giro_intervalo',async()=>{
   await advOpen([fixtureA]);await click('quick-organizer');await expect(present('organizer-rotate-range'),true);
   await orgInput('organizer-rotate-range','1,1');await click('organizer-rotate-range-right');await expect(text('organizer-message')+"?.includes('repetidas')",true);
   await orgInput('organizer-rotate-range','1-2');await click('organizer-rotate-range-right');
   await expect("Array.from(document.querySelectorAll('.organizer-grid canvas')).map(x=>x.dataset.rotation).join(',')",'90,90');
   await click('organizer-rotate-range-left');await expect("Array.from(document.querySelectorAll('.organizer-grid canvas')).map(x=>x.dataset.rotation).join(',')",'0,0');
   await click('organizer-close');await advClose();
  });
  await check('f1002e_conversao_previa_posicoes',()=>runConversionPreviewCheck({run,expect,click,present,orgInput,advOpen,advClose,fixtureA}));
  await check('f1002e_ocr_idioma_fila',async()=>{
   await ribbon('Ferramentas');await click('ocr-batch-open');await expect("document.querySelectorAll('[data-testid=batch-queue-row]').length",3);
   await selectValue('batch-bulk-language','por+eng');await click('batch-apply-language');
   for(const id of ['por','eng','pdf'])await expect(value('batch-language-'+id),'por+eng');
   await selectValue('batch-bulk-language','default');await click('batch-apply-language');await expect(value('batch-language-pdf'),'auto');await expect(value('batch-language-por'),'por');await expect(value('batch-language-eng'),'eng');
   await click('batch-close');await expect(present('ocr-batch-dialog'),false);
  });
  await check('f1002f_formulario_dados_json',async()=>{
   await click('form-lab-open');await click('form-inspect');await expect(text('form-status')+"?.includes('7 campos')",true);
   const data={version:1,name:'Ação fictícia',quantity:'3',price:'12,35',checked:true,radio:'B',choice:'Consulta',extra:true,extraText:'Revisão'};
   await fill('form-json',JSON.stringify(data));await click('form-json-import');await expect(text('form-total'),'37.05');await expect(value('form-name'),data.name);
   await click('form-json-export');assert.deepEqual(JSON.parse(await run(value('form-json'))),data);
   await fill('form-json',JSON.stringify({...data,total:'0'}));await click('form-json-import');await expect(text('form-status')+"?.includes('Campos anteriores preservados')",true);await expect(text('form-total'),'37.05');
   await click('form-close');
  });
  await check('f1002f_terceiro_pipeline_e_hashes',async()=>{
   const dir=fs.mkdtempSync(path.join(tempProfile,'f1002f-'));await click('pipeline-open');await selectValue('pipeline-preset','rotate-compress-text');await click('pipeline-preview');await expect(text('pipeline-status')+"?.includes('Prévia pronta')",true);
   await expect(text('pipeline-row-estudo')+"?.includes('MR_estudo.txt')",true);await click('pipeline-confirm');
   dialog.showOpenDialog=async()=>({canceled:false,filePaths:[dir]});await click('pipeline-start');await expect(text('pipeline-status')+"?.includes('Lote concluído')",true,1200);
   const report=JSON.parse(fs.readFileSync(path.join(dir,'MR_pipeline_relatorio.json'),'utf8'));assert.equal(report.pipeline,'rotate-compress-text');assert.deepEqual(report.rows.map(r=>r.status),['done','done','blocked','blocked','blocked']);
   assert.equal(report.originalsPreserved,true);assert.equal(fs.readdirSync(dir).length,5);
   for(const row of report.rows)for(const o of row.outputs)assert.equal(hash(path.join(dir,o.name)),o.sha256);
   assert.match(fs.readFileSync(path.join(dir,'MR_estudo.txt'),'utf8'),/Estudo fictício - página 2/);assert.deepEqual(fixtures.map(hash),before);
   await click('pipeline-close');
  });
 }finally {
  dialog.showOpenDialog=originalOpen;dialog.showSaveDialog=originalSave;
  for(const [id,closer,discard] of [['editor-lab-dialog','editor-lab-close','editor-lab-discard-close'],['epub-editor-dialog','epub-editor-close','epub-editor-discard-close'],['organizer-dialog','organizer-close'],['convert-dialog','convert-close'],['ocr-batch-dialog','batch-close'],['form-lab-dialog','form-close'],['pipeline-dialog','pipeline-close']]){
   if(await run(present(id))){await click(closer);if(discard&&await run(present(discard)))await click(discard);}
  }
  await advClose();
 }
}
// Wait for PDF permissions before operating the disabled fieldset. The default
// all-pages preview is identical to the first range's preview, so it cannot
// serve as proof that the range radio was actually selected.
async function runConversionPreviewCheck({run,expect,click,present,orgInput,advOpen,advClose,fixtureA}){
 const t=id=>"document.querySelector('[data-testid="+id+"]')",value=id=>t(id)+"?.value",text=id=>t(id)+"?.textContent";
 try{
  await advOpen([fixtureA]);
  await run("Array.from(document.querySelectorAll('.ribbon-tabs button')).find(e=>e.textContent==='Arquivo').click()");
  await click('convert-pdf');
  await expect(present('convert-dialog'),true);
  await expect(t('convert-custom')+"?.matches(':disabled')",false,640);
  await expect(t('convert-submit')+"?.disabled",false,640);
  await click('convert-custom');
  await expect(t('convert-custom')+"?.checked",true);
  await expect(t('convert-range')+"?.matches(':disabled')",false);
  // Single-page range distinguishes it from the initial two-page preview.
  await orgInput('convert-range','2');
  await expect(value('convert-range'),'2');
  await expect(text('convert-page-summary'),'Páginas de saída (1): 2');
  await orgInput('convert-range','2,1,2');
  await expect(value('convert-range'),'2,1,2');
  await expect(text('convert-page-summary'),'Páginas de saída (2): 1, 2');
  await orgInput('convert-range','99');
  await expect(value('convert-range'),'99');
  await expect(text('convert-range-error'),'Intervalo fora das páginas do documento.');
  await expect(present('convert-page-summary'),false);
  await expect(t('convert-submit')+"?.disabled",true);
  // Prove recovery rather than treating a disabled dialog as success.
  await orgInput('convert-range','1');
  await expect(value('convert-range'),'1');
  await expect(text('convert-page-summary'),'Páginas de saída (1): 1');
  await expect(present('convert-range-error'),false);
  await expect(t('convert-submit')+"?.disabled",false);
 }finally{
  if(await run(present('convert-dialog')))await click('convert-close');
  await advClose();
 }
}
module.exports={runWorkflowChecks,runConversionPreviewCheck};
