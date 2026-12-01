'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
async function runCatalogChecks({run,check,expect,click,selectValue,orgInput,advOpen,advClose,store,dialog,tempProfile}){
 const dir=path.join(__dirname,'../../resources/fixtures'),names=['f1002b_pdf_1_7.pdf','f1002b_epub3.epub'];
 const refs=names.map((title,i)=>{const p=path.join(dir,title);return {title,format:i?'epub':'pdf',path:p,fingerprint:createHash('sha256').update(fs.readFileSync(p)).digest('hex')};});
 const originalSave=dialog.showSaveDialog,originalOpen=dialog.showOpenDialog;
 let items,docs;
 const count="document.querySelectorAll('[data-testid=library-item]').length";
 const notes="Array.from(document.querySelectorAll('[data-testid=notebook-row]'))";
 const reading="Array.from(document.querySelectorAll('[data-testid=reading-history] li'))";
 try{
  await check('f1002c_biblioteca_filtros_combinados',async()=>{
   items=refs.map(r=>store.addLibrary(r));store.saveReading(refs[0],1,2);
   await click('quick-library');await expect("document.querySelector('[data-testid=library-format-filter]')?.value",'all');
   await expect("document.querySelector('[data-testid=library-position-filter]')?.disabled",false);
   await orgInput('library-query','f1002b');await expect(count,2);
   await selectValue('library-format-filter','pdf');await expect(count,1);
   await selectValue('library-position-filter','recorded');await expect(count,1);
   await selectValue('library-position-filter','unrecorded');await expect(count,0);
   await click('library-clear-filters');await expect("document.querySelector('[data-testid=library-query]')?.value",'');
  });
  await check('f1002c_biblioteca_ordem_e_favoritos',async()=>{
   await orgInput('library-query','f1002b');await selectValue('library-sort','name-asc');
   await expect("document.querySelector('[data-testid=library-item] [data-testid=library-display-title]')?.textContent",names[1]);
   await selectValue('library-sort','name-desc');
   await expect("document.querySelector('[data-testid=library-item] [data-testid=library-display-title]')?.textContent",names[0]);
   await run("document.querySelector('[data-testid=library-item] [data-testid=library-favorite]').click()");
   await expect("document.querySelector('[data-testid=library-item] [data-testid=library-favorite]')?.getAttribute('aria-pressed')",'true');
   await selectValue('library-filter','favorites');await expect(count,1);
   await click('library-clear-filters');await click('library-close');
  });
  await check('f1002c_historico_busca_formato',async()=>{
   await advOpen([refs[0].path]);await advClose();
   await expect("!!document.querySelector('[data-testid=history-query]')",true);
   await orgInput('history-query','f1002b_pdf_1_7');await selectValue('history-format','pdf');
   await expect(reading+'.length',1);await expect(reading+"[0]?.textContent.includes('f1002b_pdf_1_7.pdf')",true);
   await selectValue('history-format','epub');await expect(reading+'.length',0);
   await click('history-clear-filters');await expect("document.querySelector('[data-testid=history-query]')?.value",'');
  });
  await check('f1002c_caderno_formatos_e_comentarios',async()=>{
   docs=refs.map(({path,...r})=>store.registerDocument(r));
   store.addAnnotation({documentId:docs[0].id,type:'highlight',color:'yellow',anchor:{page:1,rects:[[.1,.1,.2,.2]]},quote:'Ação F1002C',note:'Comentário F1002C',tag:'F1002C'});
   store.addAnnotation({documentId:docs[0].id,type:'highlight',color:'yellow',anchor:{page:2,rects:[[.1,.1,.2,.2]]},quote:'Ação F1002C',note:'',tag:'F1002C'});
   store.changeEpubMarks(refs[1].fingerprint,{type:'add',mark:{type:'highlight',color:'green',anchor:{chapter:0,start:0,end:4},quote:'Ação',note:'Comentário F1002C',tag:'F1002C'}});
   await click('quick-notebook');await expect("!!document.querySelector('[data-testid=notebook-source-format]')",true);
   await orgInput('notebook-query','F1002C');await selectValue('notebook-source-format','pdf');await expect(notes+'.length',2);
   await click('notebook-commented');await expect(notes+'.length',1);await expect(notes+"[0]?.textContent.includes('PDF · Página 1')",true);
   await selectValue('notebook-source-format','epub');await expect(notes+"[0]?.textContent.includes('EPUB · Seção 1')",true);await expect(notes+'.length',1);
  });
  await check('f1002c_caderno_exportacao_e_ordem',async()=>{
   const out=path.join(tempProfile,'f1002c-caderno.txt');dialog.showSaveDialog=async()=>({canceled:false,filePath:out});
   await expect("document.querySelector('[data-testid=notebook-export]')?.disabled",false);
   await click('notebook-export');await expect("document.querySelector('[data-testid=notebook-status]')?.textContent",'1 marcações exportadas: f1002c-caderno.txt');
   const txt=fs.readFileSync(out,'utf8');assert.match(txt,/Comentário F1002C/);assert.match(txt,/seção 1/);assert.doesNotMatch(txt,/página 1/);
   await click('notebook-commented');await selectValue('notebook-source-format','pdf');await selectValue('notebook-sort','page-desc');
   await expect(notes+"[0]?.textContent.includes('PDF · Página 2')",true);
   await selectValue('notebook-sort','page-asc');await expect(notes+"[0]?.textContent.includes('PDF · Página 1')",true);
   await click('notebook-clear-filters');await expect("document.querySelector('[data-testid=notebook-source-format]')?.value",'');
   await click('notebook-close');
  });
  await check('f1002c_originais_e_dados_preservados',async()=>{
   for(const r of refs)assert.equal(createHash('sha256').update(fs.readFileSync(r.path)).digest('hex'),r.fingerprint);
   assert.ok(items.every(item=>store.listLibrary().some(x=>x.id===item.id)));
   assert.equal(store.notebookRows(2000).filter(r=>r.tag==='F1002C').length,3);
  });
 }finally{
  dialog.showSaveDialog=originalSave;dialog.showOpenDialog=originalOpen;
  if(await run("!!document.querySelector('[data-testid=library-dialog]')"))await click('library-close');
  if(await run("!!document.querySelector('[data-testid=notebook]')"))await click('notebook-close');
  await advClose();
 }
}
module.exports={runCatalogChecks};
