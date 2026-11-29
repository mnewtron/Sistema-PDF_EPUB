'use strict';
const fs=require('node:fs'),{join}=require('node:path'),assert=require('node:assert/strict');
// Shared integrated checks: smoke and quality execute the same real UI flows.
async function runPhase5Checks({run,check,expect,click,present,dialog,tempProfile,editorLab,structureLab,epubEditor}){
  await check('editor_laboratorio_interface',async()=>{
    if(!(await run("!!document.querySelector('.ribbon-tabs')")))await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'F8',bubbles:true}))");
    await expect("!!document.querySelector('.ribbon-tabs')",true);
    await run("Array.from(document.querySelectorAll('.ribbon-tabs button')).find(e=>e.textContent==='Ferramentas').click()");
    await expect(present('editor-lab-open'),true);
    await click('editor-lab-open');await expect(present('editor-lab-dialog'),true);
    assert.equal(await run("document.querySelector('[data-testid=editor-lab-save]').disabled"),true);
    assert.ok((await run("document.querySelector('[data-testid=editor-lab-dialog]').textContent")).includes('Apenas o PDF sintético'));
    await click('editor-lab-close');await expect(present('editor-lab-dialog'),false);
  });
  await check('editor_laboratorio_ipc_restrito',async()=>{
    for(const j of [{version:1,operation:'preview',path:'C:/pessoal.pdf'},{version:1,operation:'replace',text:'',bytes:[1,2]},{version:2,operation:'preview'}])
      assert.equal((await run('window.marcialReader.editorLabRun('+JSON.stringify(j)+')')).ok,false);
    assert.equal((await run("window.marcialReader.editorLabSave()")).ok,false);
  });
  await check('editor_laboratorio_edicao_e_salvamento',async()=>{
    const save=dialog.showSaveDialog,output=join(tempProfile,'editor-lab.pdf'),fixture=join(__dirname,'../../resources/fixtures/editor_lab_texto.pdf');
    const source=fs.readFileSync(fixture);
    const setLab=async(id,value)=>run("(()=>{const t=document.querySelector('[data-testid="+id+"]');const p=t.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:t.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(p,'value').set.call(t,"+JSON.stringify(String(value))+");t.dispatchEvent(new Event(t.tagName==='SELECT'?'change':'input',{bubbles:true}));})()");
    try{
      await click('editor-lab-open');await expect(present('editor-lab-dialog'),true);
      await click('editor-lab-preview');await expect(present('editor-lab-image'),true,640);
      await expect("document.querySelector('[data-testid=editor-lab-image]').naturalWidth>0",true);
      const first=await run("document.querySelector('[data-testid=editor-lab-image]').src");
      await click('editor-lab-page2');const second=await run("document.querySelector('[data-testid=editor-lab-image]').src");
      await click('editor-lab-page1');
      await run("document.querySelector('[data-testid=editor-lab-object-4]').dispatchEvent(new MouseEvent('click',{bubbles:true}))");
      await expect("document.querySelector('[data-testid=editor-lab-text]')?.value",'Status: EM REVISAO');
      await setLab('editor-lab-text','Status: APROVADO');
      await click('editor-lab-replace');await expect("document.querySelector('[data-testid=editor-lab-save]').disabled",false,640);
      assert.notEqual(await run("document.querySelector('[data-testid=editor-lab-image]').src"),first);
      await click('editor-lab-page2');await expect("document.querySelector('[data-testid=editor-lab-image]').src",second);
      dialog.showSaveDialog=async()=>({canceled:true});
      await click('editor-lab-save');await expect("document.querySelector('[data-testid=editor-lab-status]').textContent",'Salvamento cancelado; edição continua preparada.');
      dialog.showSaveDialog=async()=>({canceled:false,filePath:output});
      await click('editor-lab-save');await expect("document.querySelector('[data-testid=editor-lab-status]').textContent",'Cópia editada salva: editor-lab.pdf');
      const saved=fs.readFileSync(output);assert.equal(saved.subarray(0,5).toString(),'%PDF-');assert.notDeepEqual(saved,source);
      await click('editor-lab-save');await expect("document.querySelector('[data-testid=editor-lab-status]').textContent",'Já existe um arquivo com esse nome.');
      assert.deepEqual(fs.readFileSync(output),saved);assert.deepEqual(fs.readFileSync(fixture),source);
      await click('editor-lab-close');await expect(present('editor-lab-dialog'),false);
      assert.equal((await run('window.marcialReader.editorLabSave()')).ok,false);
    }finally{dialog.showSaveDialog=save;editorLab.reset();if(await run(present('editor-lab-dialog')))await click('editor-lab-close');}
  });
  await check('editor_f502_selecao_formatacao_acumulada',async()=>{
    const setLab=async(id,value)=>run("(()=>{const t=document.querySelector('[data-testid="+id+"]');const p=t.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:t.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(p,'value').set.call(t,"+JSON.stringify(String(value))+");t.dispatchEvent(new Event(t.tagName==='SELECT'?'change':'input',{bubbles:true}));})()");
    try{
      await click('editor-lab-open');await expect(present('editor-lab-dialog'),true);
      await click('editor-lab-preview');await expect("document.querySelectorAll('.editor-lab-object').length",4,640);
      await setLab('editor-lab-selection',4);await expect("document.querySelector('[data-testid=editor-lab-text]')?.value",'Status: EM REVISAO');
      const oldX=await run("document.querySelector('[data-testid=editor-lab-object-4]').getAttribute('x')");
      await setLab('editor-lab-text','Status: revisão');await setLab('editor-lab-font','Times-Roman');await setLab('editor-lab-size',20);await setLab('editor-lab-color','#008800');await setLab('editor-lab-dx',12);await setLab('editor-lab-dy',10);
      await click('editor-lab-replace');await expect("document.querySelector('[data-testid=editor-lab-save]').disabled",false,640);
      assert.notEqual(await run("document.querySelector('[data-testid=editor-lab-object-4]').getAttribute('x')"),oldX);
      await setLab('editor-lab-selection',3);await setLab('editor-lab-text','Relatório revisto');await click('editor-lab-replace');
      await expect("document.querySelector('[data-testid=editor-lab-save]').disabled",false,640);
      await setLab('editor-lab-selection',4);await expect("document.querySelector('[data-testid=editor-lab-text]')?.value",'Status: revisão');
      assert.equal(await run("document.querySelector('[data-testid=editor-lab-font]').value"),'Times-Roman');
      assert.equal(await run("document.querySelector('[data-testid=editor-lab-color]').value"),'#008800');
      assert.equal(await run("document.querySelector('[data-testid=editor-lab-size]').value"),'20');
      const before=await run("document.querySelector('[data-testid=editor-lab-image]').src");
      await setLab('editor-lab-dx',-200);await click('editor-lab-replace');
      await expect("document.querySelector('[data-testid=editor-lab-status]').textContent.includes('fora da página')",true,640);
      assert.equal(await run("document.querySelector('[data-testid=editor-lab-image]').src"),before);
      await click('editor-lab-preview');await expect("document.querySelector('[data-testid=editor-lab-save]').disabled",true,640);
      await expect("document.querySelector('[data-testid=editor-lab-status]').textContent.includes('Documento de demonstração carregado')",true,640);
    }finally{editorLab.reset();if(await run(present('editor-lab-dialog')))await click('editor-lab-close');}
  });
  await check('editor_f503_historico_texto',async()=>{
    const setLab=async(id,value)=>run("(()=>{const t=document.querySelector('[data-testid="+id+"]');const p=t.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:t.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(p,'value').set.call(t,"+JSON.stringify(String(value))+");t.dispatchEvent(new Event(t.tagName==='SELECT'?'change':'input',{bubbles:true}));})()");
    try{
      await click('editor-lab-open');await expect(present('editor-lab-dialog'),true);
      await click('editor-lab-preview');await expect("document.querySelectorAll('.editor-lab-object').length",4,640);
      await setLab('editor-lab-selection',4);await expect("document.querySelector('[data-testid=editor-lab-text]')?.value",'Status: EM REVISAO');
      const before=await run("document.querySelector('[data-testid=editor-lab-image]').src");
      await setLab('editor-lab-text','Status: revisão');await click('editor-lab-replace');
      await expect("document.querySelector('[data-testid=editor-lab-save]').disabled",false,640);
      const edited=await run("document.querySelector('[data-testid=editor-lab-image]').src");assert.notEqual(edited,before);
      await click('editor-lab-undo');await expect("document.querySelector('[data-testid=editor-lab-image]').src",before,640);
      await expect("document.querySelector('[data-testid=editor-lab-text]').value",'Status: EM REVISAO');
      await expect("document.querySelector('[data-testid=editor-lab-redo]').disabled",false);
      assert.equal(await run("document.querySelector('[data-testid=editor-lab-save]').disabled"),true);
      await click('editor-lab-redo');await expect("document.querySelector('[data-testid=editor-lab-image]').src",edited,640);
      await expect("document.querySelector('[data-testid=editor-lab-text]').value",'Status: revisão');
      await expect("document.querySelector('[data-testid=editor-lab-save]').disabled",false);
      await click('editor-lab-preview');
      await expect("document.querySelector('[data-testid=editor-lab-mode-image]').disabled",false,640);
      assert.equal(await run("document.querySelector('[data-testid=editor-lab-undo]').disabled"),true);
    }finally{editorLab.reset();if(await run(present('editor-lab-dialog')))await click('editor-lab-close');}
  });
  await check('editor_f503_imagens_historico_e_copia',async()=>{
    const save=dialog.showSaveDialog,output=join(tempProfile,'editor-images.pdf'),fixture=join(__dirname,'../../resources/fixtures/editor_lab_images/MarcialReader_imagens_teste.pdf');
    const original=fs.readFileSync(fixture);
    const setLab=async(id,value)=>run("(()=>{const t=document.querySelector('[data-testid="+id+"]');const p=t.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(p,'value').set.call(t,"+JSON.stringify(String(value))+");t.dispatchEvent(new Event(t.tagName==='SELECT'?'change':'input',{bubbles:true}));})()");
    const select=async id=>run("document.querySelector('[data-testid=editor-image-object-"+id+"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))");
    const count="document.querySelectorAll('.editor-lab-object').length";
    const render="document.querySelector('[data-testid=editor-image-render]').src";
    const field=id=>"document.querySelector('[data-testid=editor-image-"+id+"]')?.value";
    try{
      await click('editor-lab-open');await expect(present('editor-lab-dialog'),true);
      await click('editor-lab-mode-image');await expect(present('editor-image-preview'),true);
      await click('editor-image-preview');await expect(count,1,640);
      const source=await run(render);
      await click('editor-image-page2');const second=await run(render);
      await click('editor-image-page1');await select(1);
      await expect(field('asset'),'azul');await setLab('editor-image-asset','verde');await click('editor-image-apply');
      await expect("document.querySelector('[data-testid=editor-image-save]').disabled",false,640);
      const green=await run(render);assert.notEqual(green,source);
      await click('editor-image-undo');await expect(render,source,640);
      await expect("document.querySelector('[data-testid=editor-image-redo]').disabled",false);
      await click('editor-image-redo');await expect(render,green,640);
      await click('editor-image-add');await expect(field('asset'),'verde');await click('editor-image-apply');await expect(count,2,640);
      await select(1);await setLab('editor-image-x',75);await setLab('editor-image-y',490);await setLab('editor-image-width',150);await setLab('editor-image-height',90);
      await click('editor-image-apply');
      await expect("document.querySelector('[data-testid=editor-image-object-1]').getAttribute('width')",'150',640);
      assert.equal(await run("document.querySelector('[data-testid=editor-image-object-1]').getAttribute('x')"),'75');
      await click('editor-image-delete');await expect(count,1,640);
      await click('editor-image-undo');await expect(count,2,640);
      await select(1);await setLab('editor-image-x',330);await setLab('editor-image-y',500);
      await click('editor-image-apply');await expect("document.querySelector('[data-testid=editor-image-status]').textContent.includes('colidiriam')",true,640);
      await click('editor-image-discard');await expect(field('x'),'75');
      await click('editor-image-page2');await expect(render,second,640);
      dialog.showSaveDialog=async()=>({canceled:true});
      await click('editor-image-save');await expect("document.querySelector('[data-testid=editor-image-status]').textContent",'Salvamento cancelado; edição continua preparada.');
      dialog.showSaveDialog=async()=>({canceled:false,filePath:output});
      await click('editor-image-save');await expect("document.querySelector('[data-testid=editor-image-status]').textContent",'Cópia editada salva: editor-images.pdf');
      const saved=fs.readFileSync(output);assert.equal(saved.subarray(0,5).toString(),'%PDF-');assert.notDeepEqual(saved,original);
      await click('editor-image-save');await expect("document.querySelector('[data-testid=editor-image-status]').textContent",'Já existe um arquivo com esse nome.');
      assert.deepEqual(fs.readFileSync(output),saved);assert.deepEqual(fs.readFileSync(fixture),original);
      await click('editor-image-preview');await expect(render,source,640);
      await expect("document.querySelector('[data-testid=editor-lab-mode-text]').disabled",false);
      await click('editor-lab-mode-text');await expect(present('editor-lab-preview'),true);
    }finally{dialog.showSaveDialog=save;editorLab.reset();if(await run(present('editor-lab-dialog')))await click('editor-lab-close');}
  });
  await check('estrutura_f504_ipc_restrita',async()=>{
    const plan=require('./pdf-structure.cjs').INITIAL;
    assert.equal((await run('window.marcialReader.structurePrepare('+JSON.stringify({...plan,path:'C:/pessoal.pdf'})+')')).ok,false);
    assert.equal((await run('window.marcialReader.structurePrepare('+JSON.stringify({...plan,links:[{page:1,label:'Inválido',kind:'external',targetPage:1,url:'javascript:alert(1)'}]})+')')).ok,false);
    assert.equal((await run('window.marcialReader.structureSave()')).ok,false);
  });
  await check('estrutura_f504_elementos_e_intervalo',async()=>{
    const field=id=>"document.querySelector('[data-testid=structure-"+id+"]')";
    const set=async(id,value)=>run("(()=>{const t="+field(id)+";const p=t.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:t.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(p,'value').set.call(t,"+JSON.stringify(String(value))+");t.dispatchEvent(new Event(t.tagName==='SELECT'?'change':'input',{bubbles:true}));})()");
    try{
      await click('structure-open');await expect(present('structure-dialog'),true);await click('structure-preview');
      await expect(field('status')+".textContent",'Demonstração original carregada.',640);await expect(field('render')+".naturalWidth>0",true);
      const first=await run(field('render')+'.src');
      await click('structure-page-2');const second=await run(field('render')+'.src');
      await set('title','Título revisado');await set('author','Autor de teste');await set('subject','Organização');await set('keywords','revisão');
      await set('header','Cabeçalho');await set('footer','Rodapé');await set('watermark','RASCUNHO');await click('structure-numbering');await set('from',2);await set('to',3);
      await click('structure-apply');await expect(field('status')+".textContent",'PDF conferido e preparado. Salve uma nova cópia.',640);
      assert.notEqual(await run(field('render')+'.src'),second);await click('structure-page-1');await expect(field('render')+'.src',first);
      await set('from',3);await set('to',1);await click('structure-apply');
      await expect(field('status')+".textContent.includes('Intervalo inválido')",true,640);assert.equal(await run(field('render')+'.src'),first);
      await click('structure-discard');await expect(field('from')+'.value','2');await expect(field('save')+'.disabled',false);
      await click('structure-preview');await expect(field('status')+".textContent",'Demonstração original carregada.',640);assert.equal(await run(field('save')+'.disabled'),true);
    }finally{structureLab.reset();if(await run(present('structure-dialog')))await click('structure-close');}
  });
  await check('estrutura_f504_links_marcadores_anexo_e_salvamento',async()=>{
    const save=dialog.showSaveDialog,output=join(tempProfile,'estrutura-editada.pdf'),fixture=join(__dirname,'../../resources/fixtures/editor_lab_structure.pdf'),source=fs.readFileSync(fixture);
    const field=id=>"document.querySelector('[data-testid=structure-"+id+"]')";
    const set=async(id,value)=>run("(()=>{const t="+field(id)+";const p=t.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:t.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(p,'value').set.call(t,"+JSON.stringify(String(value))+");t.dispatchEvent(new Event(t.tagName==='SELECT'?'change':'input',{bubbles:true}));})()");
    try{
      await click('structure-open');await expect(present('structure-dialog'),true);
      await click('structure-preview');await expect(field('status')+".textContent",'Demonstração original carregada.',640);
      await click('structure-link-add');await expect(field('link-label-0')+'.value','Ir para página 3');await click('structure-link-add');await set('link-kind-1','external');await set('link-label-1','Portal de teste');
      await click('structure-bookmark-add');await set('bookmark-title-0','Conclusão');await set('bookmark-page-0',3);await set('attachment','Nota em português\nSegunda linha');await click('structure-apply');
      await expect(field('status')+".textContent",'PDF conferido e preparado. Salve uma nova cópia.',640);await expect(present('structure-link-hotspot'),true);
      await click('structure-link-hotspot');await expect(field('page')+'.textContent','3/3');
      await click('structure-page-2');await expect(field('external-link')+'.textContent','Link externo (não aberto): https://example.com/');
      await click('structure-bookmark-go-0');await expect(field('page')+'.textContent','3/3');await expect(field('embedded')+".textContent.includes('Nota em português')",true);
      dialog.showSaveDialog=async()=>({canceled:true});await click('structure-save');await expect(field('status')+".textContent",'Salvamento cancelado; cópia preparada preservada.');
      dialog.showSaveDialog=async()=>({canceled:false,filePath:output});await click('structure-save');await expect(field('status')+".textContent",'Cópia salva: estrutura-editada.pdf');
      const saved=fs.readFileSync(output);assert.deepEqual(saved.subarray(0,source.length),source);assert.ok(saved.length>source.length);
      await click('structure-save');await expect(field('status')+".textContent",'Já existe um arquivo com esse nome.');assert.deepEqual(fs.readFileSync(output),saved);assert.deepEqual(fs.readFileSync(fixture),source);
      await click('structure-link-remove-1');await click('structure-link-remove-0');await click('structure-bookmark-remove-0');await click('structure-attachment-remove');await set('title','Outro título');
      await click('structure-apply');await expect(field('status')+".textContent",'PDF conferido e preparado. Salve uma nova cópia.',640);await expect(present('structure-embedded'),false);await expect(present('structure-bookmark-go-0'),false);
      await click('structure-page-1');await expect(present('structure-link-hotspot'),false);
    }finally{dialog.showSaveDialog=save;structureLab.reset();if(await run(present('structure-dialog')))await click('structure-close');}
  });
  await check('f505_comparacao_pdf_textual_visual_relatorio',async()=>{
    const oldOpen=dialog.showOpenDialog,oldSave=dialog.showSaveDialog,fa=join(__dirname,'../../resources/fixtures/comparacao_A.pdf'),fb=join(__dirname,'../../resources/fixtures/comparacao_B.pdf'),out=join(tempProfile,'comparacao.txt');
    const originals=[fs.readFileSync(fa),fs.readFileSync(fb)];
    const field=id=>"document.querySelector('[data-testid=compare-"+id+"]')";
    const set=async(id,v)=>run("(()=>{const t="+field(id)+";const p=t.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(p,'value').set.call(t,"+JSON.stringify(String(v))+");t.dispatchEvent(new Event(t.tagName==='SELECT'?'change':'input',{bubbles:true}));})()");
    async function closeTabs(){for(let i=0;i<5&&await run("!!document.querySelector('.close-tab')");i++){await run("document.querySelector('.close-tab').click()");}await expect("document.querySelectorAll('.tab-pair').length",0);}
    try{
      await closeTabs();dialog.showOpenDialog=async()=>({canceled:false,filePaths:[fa,fb]});
      await click('quick-open');await expect("document.querySelectorAll('.tab-pair').length",2,640);await expect("document.querySelector('[data-testid=pdf-paper]')?.dataset.ready",'true',640);
      if(!(await run("!!document.querySelector('.ribbon-tabs')")))await run("window.dispatchEvent(new KeyboardEvent('keydown',{key:'F8',bubbles:true}))");
      await run("Array.from(document.querySelectorAll('.ribbon-tabs button')).find(e=>e.textContent==='Ferramentas').click()");
      await click('compare-open');await expect(present('compare-dialog'),true);
      await set('from',3);await set('to',2);await click('compare-run');await expect(field('status')+".textContent.includes('intervalo válido')",true);
      await set('from',1);await set('to',4);await click('compare-run');await expect(field('status')+".textContent",'Comparação concluída.',640);
      await expect(field('count')+".textContent",'3 de 4 páginas com diferenças detectadas');
      await expect(field('page-heading')+".textContent",'Página 2 · Modificada');
      await expect(field('before')+".textContent.includes('pendente')",true);await expect(field('after')+".textContent.includes('aprovada')",true);
      await expect(field('image-diff')+".naturalWidth>0",true);
      await click('compare-page-3');await expect(field('page-heading')+".textContent",'Página 3 · Modificada',640);assert.equal(await run(present('compare-before')),false);
      await click('compare-page-4');await expect(field('page-heading')+".textContent",'Página 4 · Adicionada',640);assert.equal(await run(present('compare-image-a')),false);
      await click('compare-only');await expect(present('compare-page-1'),true);await click('compare-page-1');await expect(field('page-heading')+".textContent",'Página 1 · Sem diferença detectada',640);
      dialog.showSaveDialog=async()=>({canceled:true});await click('compare-export');await expect(field('status')+".textContent",'Exportação cancelada.');
      dialog.showSaveDialog=async()=>({canceled:false,filePath:out});await click('compare-export');await expect(field('status')+".textContent",'Relatório salvo: comparacao.txt');
      const saved=fs.readFileSync(out,'utf8');assert.ok(saved.includes('Página 4 — Adicionada'));assert.ok(saved.includes('pendente'));assert.ok(saved.includes('aprovada'));
      await click('compare-export');await expect(field('status')+".textContent",'Já existe um arquivo com esse nome.');assert.equal(fs.readFileSync(out,'utf8'),saved);
      const v=await run(field('a')+'.value');await set('b',v);await expect(field('run')+'.disabled',true);
      assert.deepEqual(fs.readFileSync(fa),originals[0]);assert.deepEqual(fs.readFileSync(fb),originals[1]);
    }finally{if(await run(present('compare-dialog')))await click('compare-close');dialog.showOpenDialog=oldOpen;dialog.showSaveDialog=oldSave;await closeTabs();}
  });
  await check('f505_epub_editor_metadados_capitulos_exportacao',async()=>{
    const oldSave=dialog.showSaveDialog,oldOpen=dialog.showOpenDialog,out=join(tempProfile,'f505-editado.epub'),fixture=join(__dirname,'../../resources/fixtures/editor_lab_epub.epub'),source=fs.readFileSync(fixture);
    const field=id=>"document.querySelector('[data-testid=epub-editor-"+id+"]')";
    const set=async(id,v)=>run("(()=>{const t="+field(id)+";const p=t.tagName==='SELECT'?HTMLSelectElement.prototype:t.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(p,'value').set.call(t,"+JSON.stringify(String(v))+");t.dispatchEvent(new Event(t.tagName==='SELECT'?'change':'input',{bubbles:true}));})()");
    try{
      await click('epub-editor-open');await expect(present('epub-editor-dialog'),true);await click('epub-editor-preview');
      await expect(field('status')+".textContent",'Demonstração original carregada.',640);
      await expect(field('content')+".textContent.includes('primeiro capítulo')",true);
      await set('title','Livro revisado');await set('author','Autor de teste');await set('publisher','Editora teste');await set('language','en');await set('description','Descrição de teste');
      await set('chapter-title','Introdução revisada');await set('body','Ação e revisão <b>literal</b>.\n\nSegundo parágrafo.');await click('epub-editor-chapter-1');
      await set('body','Capítulo dois revisado.');await click('epub-editor-apply');
      await expect(field('status')+".textContent",'EPUB conferido e preparado. Salve uma nova cópia.',640);
      await expect(field('preview-title')+'.textContent','Livro revisado');await expect(field('content')+".textContent.includes('Capítulo dois revisado.')",true);
      await click('epub-editor-chapter-0');await expect(field('content')+".textContent.includes('<b>literal</b>')",true);
      assert.equal(await run(field('content')+".querySelector('b')===null"),true);
      await set('title','');await click('epub-editor-apply');await expect(field('status')+".textContent.includes('Preencha')",true,640);
      await expect(field('preview-title')+'.textContent','Livro revisado');await click('epub-editor-discard');await expect(field('title')+'.value','Livro revisado');
      dialog.showSaveDialog=async()=>({canceled:true});await click('epub-editor-save');await expect(field('status')+".textContent",'Salvamento cancelado; cópia preparada preservada.');
      dialog.showSaveDialog=async()=>({canceled:false,filePath:out});await click('epub-editor-save');await expect(field('status')+".textContent",'Cópia EPUB salva: f505-editado.epub');
      const saved=fs.readFileSync(out);assert.notDeepEqual(saved,source);await click('epub-editor-save');await expect(field('status')+".textContent",'Já existe um arquivo com esse nome.');assert.deepEqual(fs.readFileSync(out),saved);
      assert.deepEqual(fs.readFileSync(fixture),source);
      await click('epub-editor-preview');await expect(field('status')+".textContent",'Demonstração original carregada.',640);await expect(field('save')+'.disabled',true);
      await click('epub-editor-close');dialog.showOpenDialog=async()=>({canceled:false,filePaths:[out]});await click('quick-open');await expect(present('epub-reader'),true,640);
      await expect("document.querySelector('.tab-pair.active .tab')?.textContent",'f505-editado.epub',640);
    }finally{if(await run(present('epub-editor-dialog')))await click('epub-editor-close');for(let i=0;i<5&&await run("!!document.querySelector('.close-tab')");i++)await run("document.querySelector('.close-tab').click()");epubEditor.reset();dialog.showOpenDialog=oldOpen;dialog.showSaveDialog=oldSave;}
  });
  await check('f505_ipc_editor_e_relatorio_restritos',async()=>{
    assert.equal((await run("window.marcialReader.epubEditorPrepare({path:'C:/livro.epub'})")).ok,false);
    assert.equal((await run("window.marcialReader.epubEditorSave()")).ok,false);
    assert.equal((await run("window.marcialReader.compareExport('inválido')")).ok,false);
  });
}
module.exports={runPhase5Checks};
