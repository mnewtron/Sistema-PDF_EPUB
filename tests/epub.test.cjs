'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {validateArchive,limits}=require('../src/main/epub-archive.cjs');
const {createPdfService,readEpub}=require('../src/main/pdf-service.cjs');
const {openStore}=require('../src/main/store.cjs');
const {ORIGIN}=require('../src/main/security.cjs');
const model=require('../src/modules/epub/epub-model.ts'),shell=require('../src/renderer/shell-model.ts');
const controls=require('../src/modules/epub/reading-controls.ts');
const file=n=>path.join(__dirname,'../resources/fixtures',n);
const e2=file('MarcialReader_teste_epub2.epub'),e3=file('MarcialReader_teste_epub3.epub');
test('EPUB 2/3 válidos admitidos; bytes originais preservados',async()=>{for(const p of [e2,e3]){const b=await fs.readFile(p);assert.ok((await validateArchive(b)).count>3);assert.deepEqual(await readEpub(p,limits.compressed),b);assert.deepEqual(await fs.readFile(p),b);}});
test('ZIP inválido e entrada com traversal rejeitados',async()=>{for(const n of ['invalido.epub','caminho_invalido.epub'])await assert.rejects(readEpub(file(n),limits.compressed));});
test('caminho interno de imagem e fragmento',()=>{assert.equal(model.archivePath('/OEBPS/c1.xhtml','picture.png'),'/OEBPS/picture.png');assert.equal(model.archivePath('/OEBPS/Text/c1.xhtml','../Images/p.png'),'/OEBPS/Images/p.png');assert.equal(model.archivePath('/OEBPS/nav.xhtml','c1.xhtml#id'),'/OEBPS/c1.xhtml');});
test('URL remota, javascript, data, file e separadores ambíguos rejeitados',()=>{for(const s of ['https://teste/a.png','//teste/a.png',' javascript:alert(1)','data:image/png;base64,x','file:///a.png','x%2fy.png','x\\y.png','a.png?q=x'])assert.equal(model.archivePath('/a/b.xhtml',s),null,s);});
test('tag de execução, formulários e SVG descartados',()=>{for(const t of ['script','iframe','object','svg','link','style','form']){assert.ok(model.DROP_TAGS.has(t));assert.ok(!model.SAFE_TAGS.has(t));}});
test('imagens somente formatos raster conhecidos',()=>{assert.equal(model.imageType(Uint8Array.from([137,80,78,71,13,10,26,10])),'image/png');assert.equal(model.imageType(Uint8Array.from([255,216,255])),'image/jpeg');assert.equal(model.imageType(Buffer.from('<svg>')),null);});
test('limites tipográficos e preferências inválidas normalizadas',()=>{assert.deepEqual(model.readingState({font:999,paper:'x',chapter:99,fraction:-3},3),{...model.EPUB_DEFAULT,font:52,chapter:2});assert.equal(controls.stepFontSize(52,1),52);assert.equal(controls.stepFontSize(8,-1),8);});
test('paginação de tela por colunas e referência global estável',()=>{assert.equal(model.pageCount(1064,500,32),3);assert.equal(model.pageIndex(.5,7),3);assert.equal(model.virtualPosition([1024,2048],1,.5).total,3);assert.equal(model.virtualPosition([1024,2048],1,1,true).page,3);});
test('PDF e EPUB compartilham cinco abas e estado independente',()=>{let w=shell.addPdfArea(shell.newWorkspace(),'A','a',3);for(let i=0;i<5;i++)w=shell.addEpubArea(w,'B','b'+i,model.EPUB_DEFAULT);assert.equal(w.areas.length,5);w=shell.updateEpubArea(w,2,{font:52,chapter:1});assert.equal(w.areas[1].epub.state.font,52);assert.equal(w.areas[2].epub.state.font,12);assert.equal(w.areas[0].pdf.page,1);});
test('SQLite EPUB por revisão, validação estrita, diretório separado',()=>{const db=openStore(':memory:');try{const a='a'.repeat(64),b='b'.repeat(64);db.setEpubDirectory('C:/livros');db.setPdfDirectory('C:/pdfs');assert.equal(db.getEpubDirectory(),'C:/livros');assert.equal(db.getPdfDirectory(),'C:/pdfs');const state={...model.EPUB_DEFAULT,font:36,paper:'sepia',chapter:2,fraction:.5};db.setEpubState(a,state);assert.deepEqual(db.getEpubState(a),state);assert.deepEqual(db.getEpubState(b),model.EPUB_DEFAULT);assert.throws(()=>db.setEpubState(a,{...state,path:'private'}));assert.throws(()=>db.setEpubState(a,{...state,font:53}));}finally{db.close();}});
test('IPC misto, limites, rejeição inválido e autorização EPUB',async()=>{const db=openStore(':memory:');const frame={url:ORIGIN},wc={mainFrame:frame},win={webContents:wc,isDestroyed:()=>false},ev={senderFrame:frame,sender:wc};let paths=[e2,file('invalido.epub'),file('estudo_A.pdf'),e3];try{const svc=createPdfService({showOpenDialog:async(_w,o)=>{assert.ok(o.filters[0].extensions.includes('epub'));return {canceled:false,filePaths:paths};}},()=>win,db);assert.equal((await svc.openDocuments(ev,5,'bad')).ok,false);const result=await svc.openDocuments(ev,5,'all');assert.equal(result.value.files.length,3);assert.equal(result.value.errors.length,1);const [book,pdf]=result.value.files;assert.equal(book.format,'epub');assert.equal(pdf.format,'pdf');assert.equal(svc.loadEpubState({},book.id).ok,false);assert.equal(svc.loadEpubState(ev,pdf.id).ok,false);assert.equal(svc.saveEpubState(ev,book.id,{...model.EPUB_DEFAULT,font:48}).ok,true);assert.equal(svc.loadEpubState(ev,book.id).value.font,48);paths=[e2];assert.equal((await svc.openDocuments(ev,2,'epub')).value.files.length,0);svc.release(ev,book.id);assert.equal(svc.loadEpubState(ev,book.id).ok,false);const next=(await svc.openDocuments(ev,2,'epub')).value.files[0];assert.equal(svc.loadEpubState(ev,next.id).value.font,48);}finally{db.close();}});
test('estado EPUB persiste em arquivo SQLite após fechar e reabrir',async()=>{
 const os=require('node:os');const dir=await fs.mkdtemp(path.join(os.tmpdir(),'mr-epub-'));const dbPath=path.join(dir,'test.sqlite'),hash='e'.repeat(64);
 try{let db=openStore(dbPath);const state={...model.EPUB_DEFAULT,chapter:2,fraction:.25,font:22,family:'times',paper:'dark'};db.setEpubState(hash,state);db.setEpubDirectory('C:/meus livros');db.close();db=openStore(dbPath);assert.deepEqual(db.getEpubState(hash),state);assert.equal(db.getEpubDirectory(),'C:/meus livros');db.close();}finally{await fs.rm(dir,{recursive:true,force:true});}
});
test('MEL-02: Papel Escuro (Preto) aceito no modelo e persistido no SQLite',()=>{
 assert.equal(model.readingState({paper:'black'},3).paper,'black');
 const db=openStore(':memory:');
 try{const hash='f'.repeat(64),state={...model.EPUB_DEFAULT,paper:'black'};db.setEpubState(hash,state);assert.equal(db.getEpubState(hash).paper,'black');}finally{db.close();}
});
test('MEL-12: Sumário agrupa divisores em caixa alta (menu e submenu)',()=>{
 const tree=model.buildTocTree([
  {label:'Capítulo quatro',chapter:3,depth:0},
  {label:'QUATRO MESES DEPOIS',chapter:4,depth:0},
  {label:'Capítulo cinco',chapter:5,depth:0},
  {label:'Capítulo seis',chapter:6,depth:0},
  {label:'SEIS MESES DEPOIS',chapter:7,depth:0},
  {label:'Capítulo vinte',chapter:8,depth:0},
  {label:'Epílogo',chapter:9,depth:0}
 ]);
 assert.equal(tree.length,4);
 assert.equal(tree[1].entry.label,'QUATRO MESES DEPOIS');
 assert.deepEqual(tree[1].children.map(c=>c.entry.label),['Capítulo cinco','Capítulo seis']);
 assert.equal(tree[2].entry.label,'SEIS MESES DEPOIS');
 assert.deepEqual(tree[2].children.map(c=>c.entry.label),['Capítulo vinte']);
 assert.equal(tree[3].entry.label,'Epílogo');
});
