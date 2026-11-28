'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {openStore}=require('../src/main/store.cjs');
const {createPdfService}=require('../src/main/pdf-service.cjs');
const {ORIGIN}=require('../src/main/security.cjs');
const {localMetadata,rasterDimensions}=require('../src/renderer/library-metadata.ts');
const fixture=path.join(__dirname,'../resources/fixtures/estudo_A.pdf');
const cover='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/n1sAAAAASUVORK5CYII=';
const draft={fingerprint:'c'.repeat(64),title:'a.pdf',format:'pdf',path:fixture};
const metadata={title:'Livro',author:'Autor',publisher:'Editora',date:'2026',language:'pt-BR',subject:'Estudo',cover};
function temp(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mr302-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return path.join(dir,'db.sqlite');}
test('metadados persistem e catálogo anterior admite enriquecimento sem duplicar',t=>{
 const p=temp(t);let db=openStore(p),entry;
 try{entry=db.addLibrary(draft);assert.deepEqual(db.libraryMetadata([entry.id]),{});assert.equal(db.addLibrary(draft,metadata).id,entry.id);assert.equal(db.listLibrary().length,1);}finally{db.close();}
 db=openStore(p);try{assert.deepEqual(db.libraryMetadata([entry.id])[entry.id],metadata);assert.equal(db.getLibrary(entry.id).path,fixture);}finally{db.close();}
});
test('recadastro incompleto conserva metadados e miniatura anteriores',t=>{
 const db=openStore(':memory:');t.after(()=>db.close());const row=db.addLibrary(draft,metadata);
 db.addLibrary({...draft,title:'novo.pdf'},localMetadata({title:'Novo título'}));const got=db.libraryMetadata([row.id])[row.id];assert.equal(got.title,'Novo título');assert.equal(got.author,'Autor');assert.equal(got.cover,cover);assert.equal(db.listLibrary()[0].title,'novo.pdf');
});
test('validação de metadados e capa é atômica, rejeita HTML, URL, dimensões e campos extras',t=>{
 const db=openStore(':memory:');t.after(()=>db.close());
 const raw=Buffer.from(cover.split(',')[1],'base64');raw.writeUInt32BE(500,16);
 for(const patch of [{cover:'https://exemplo.test/capa.png'},{cover:'data:image/svg+xml;base64,AAAA'},{cover:'data:image/png;base64,abcd'},{cover:'data:image/png;base64,'+raw.toString('base64')},{title:'x'.repeat(301)},{extra:true}]){
  assert.throws(()=>db.addLibrary(draft,{...metadata,...patch}));assert.equal(db.listLibrary().length,0);
 }
});
test('consulta de metadados limitada a 12 registros, remoção preserva preferências PDF',t=>{
 const db=openStore(':memory:');t.after(()=>db.close());const row=db.addLibrary(draft,metadata);db.setPdfView(draft.fingerprint,{fit:'width',zoom:100});
 assert.throws(()=>db.libraryMetadata(Array(13).fill(row.id)));assert.throws(()=>db.libraryMetadata([row.id,row.id]));assert.throws(()=>db.libraryMetadata(['bad']));assert.ok(db.removeLibrary(row.id));assert.deepEqual(db.libraryMetadata([row.id]),{});assert.equal(db.getPdfView(draft.fingerprint).fit,'width');
 const next=db.addLibrary(draft);assert.notEqual(next.id,row.id);assert.deepEqual(db.libraryMetadata([next.id]),{});
});
test('IPC de metadados exige origem autorizada e lease para gravação',async t=>{
 const db=openStore(':memory:');t.after(()=>db.close());const frame={url:ORIGIN},wc={mainFrame:frame},win={webContents:wc,isDestroyed:()=>false},ev={sender:wc,senderFrame:frame};
 const svc=createPdfService({showOpenDialog:async()=>({canceled:false,filePaths:[fixture]})},()=>win,db);
 assert.equal(svc.libraryMetadata({},[]).ok,false);assert.equal(svc.addLibrary(ev,'bad',metadata).ok,false);
 const file=(await svc.open(ev,1)).value.files[0];const row=svc.addLibrary(ev,file.id,metadata).value;
 assert.deepEqual(svc.libraryMetadata(ev,[row.id]).value[row.id],metadata);assert.equal(svc.libraryMetadata(ev,'bad').ok,false);assert.equal(svc.libraryMetadata({},[row.id]).ok,false);
 assert.equal(Object.hasOwn(row,'path'),false);assert.equal(Object.hasOwn(row,'fingerprint'),false);
});
test('normalização de texto e identificação de dimensões raster sem executar conteúdo',()=>{
 const m=localMetadata({title:' A\nB\u0000 ',author:'X'.repeat(400),date:123});assert.equal(m.title,'A B');assert.equal(m.author.length,300);assert.equal(m.date,'');
 assert.deepEqual(rasterDimensions(Buffer.from(cover.split(',')[1],'base64')),{width:1,height:1,mime:'image/png'});
 assert.equal(rasterDimensions(Buffer.from('<svg width="100" height="100"/>')),null);
 const jpeg=Buffer.from([255,216,255,192,0,8,8,0,30,0,20,3,255,217]);assert.deepEqual(rasterDimensions(jpeg),{width:20,height:30,mime:'image/jpeg'});
});
