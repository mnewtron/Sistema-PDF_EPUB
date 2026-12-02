'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {openStore}=require('../src/main/store.cjs');
const {createPdfService}=require('../src/main/pdf-service.cjs');
const {ORIGIN}=require('../src/main/security.cjs');
const {newWorkspace,addPdfArea,pdfViewPreference}=require('../src/renderer/shell-model.ts');
const A=path.join(__dirname,'../resources/fixtures/estudo_A.pdf'),B=path.join(__dirname,'../resources/fixtures/estudo_B.pdf');
const fp='a'.repeat(64),fp2='b'.repeat(64);
function temp(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mr036-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return path.join(dir,'data.sqlite');}
function context(db,files=[A,B]){
 const frame={url:ORIGIN},wc={mainFrame:frame},win={webContents:wc,isDestroyed:()=>false},ev={sender:wc,senderFrame:frame};
 return {ev,svc:createPdfService({showOpenDialog:async()=>({canceled:false,filePaths:files})},()=>win,db)};
}
test('ajustes PDF são independentes e reaparecem depois de fechar e reabrir SQLite',t=>{
 const p=temp(t);let db=openStore(p);try{
 assert.deepEqual(db.getPdfView(fp),{fit:'page',zoom:100});
 db.setPdfView(fp,{fit:'width',zoom:130});db.setPdfView(fp2,{fit:'page',zoom:90});
 }finally{db.close();}
 db=openStore(p);try{assert.deepEqual(db.getPdfView(fp),{fit:'width',zoom:130});assert.deepEqual(db.getPdfView(fp2),{fit:'page',zoom:90});db.setPdfView(fp,{fit:'manual',zoom:160});assert.deepEqual(db.getPdfView(fp),{fit:'manual',zoom:160});assert.ok(db.integrity());}finally{db.close();}
});
test('validação estrita de ajuste PDF e ausência de interferência com EPUB',t=>{
 const db=openStore(':memory:');t.after(()=>db.close());
 const epub=db.getEpubState(fp);db.setPdfView(fp,{fit:'width',zoom:100});
 for(const value of [{fit:'width',zoom:49},{fit:'manual',zoom:501},{fit:'page',zoom:101.5},{fit:'x',zoom:100},{fit:'width',zoom:100,extra:1},null])assert.throws(()=>db.setPdfView(fp,value));
 assert.throws(()=>db.getPdfView('bad'));assert.deepEqual(db.getPdfView(fp),{fit:'width',zoom:100});assert.deepEqual(db.getEpubState(fp),epub);
});
test('IPC de ajuste exige lease PDF e origem autorizada',async t=>{
 const db=openStore(':memory:');t.after(()=>db.close());const {ev,svc}=context(db);
 const id=(await svc.open(ev,1)).value.files[0].id;
 assert.equal(svc.loadPdfView({},id).ok,false);assert.equal(svc.savePdfView({},id,{fit:'width',zoom:100}).ok,false);
 assert.equal(svc.savePdfView(ev,id,{fit:'width',zoom:100}).ok,true);assert.deepEqual(svc.loadPdfView(ev,id).value,{fit:'width',zoom:100});
 svc.release(ev,id);assert.equal(svc.loadPdfView(ev,id).ok,false);
});
test('biblioteca e ajuste persistem entre reinícios reais do banco e do serviço',async t=>{
 const p=temp(t);let db=openStore(p),entry;const bytes=fs.readFileSync(A);
 try{const {ev,svc}=context(db);const opened=(await svc.open(ev,2)).value.files;entry=svc.addLibrary(ev,opened[0].id).value;
 assert.ok(svc.savePdfView(ev,opened[0].id,{fit:'width',zoom:140}).ok);
 assert.ok(svc.savePdfView(ev,opened[1].id,{fit:'page',zoom:100}).ok);
 }finally{db.close();}
 db=openStore(p);try{const {ev,svc}=context(db);assert.equal(svc.listLibrary(ev).value[0].id,entry.id);
 const f=(await svc.openLibrary(ev,1,entry.id)).value.files[0];assert.deepEqual(svc.loadPdfView(ev,f.id).value,{fit:'width',zoom:140});
 svc.release(ev,f.id);assert.ok(svc.removeLibrary(ev,entry.id).value);
 const files=(await svc.open(ev,2)).value.files;assert.deepEqual(svc.loadPdfView(ev,files[0].id).value,{fit:'width',zoom:140});assert.deepEqual(svc.loadPdfView(ev,files[1].id).value,{fit:'page',zoom:100});assert.deepEqual(fs.readFileSync(A),bytes);
 }finally{db.close();}
});
test('modelo de aba restaura ajuste e zoom sem mudar layout, orientação e página inicial',()=>{
 const w=addPdfArea(newWorkspace(),'A','a',3,{fit:'width',zoom:140});
 assert.deepEqual(w.areas[0].pdf,{key:'a',pages:3,page:1,fit:'width',zoom:140,dark:false,rotation:0,layout:'continuous'});
 assert.deepEqual(pdfViewPreference({fit:'bad',zoom:999}),{fit:'page',zoom:500});
 assert.deepEqual(pdfViewPreference(null),{fit:'page',zoom:100});
});

test('novo padrão página inteira e rolagem contínua, incluindo limite e preferência salva',()=>{
 const w=addPdfArea(newWorkspace(),'Novo','n',1000);
 assert.equal(w.areas[0].pdf.fit,'page');assert.equal(w.areas[0].pdf.layout,'continuous');
 const large=addPdfArea(w,'Grande','g',10001);
 assert.equal(large.areas[1].pdf.layout,'single');assert.equal(large.areas[1].pdf.fit,'page');
 const saved=addPdfArea(large,'Salvo','s',3,{fit:'manual',zoom:170},2);
 assert.equal(saved.areas[2].pdf.fit,'manual');assert.equal(saved.areas[2].pdf.zoom,170);assert.equal(saved.areas[2].pdf.layout,'continuous');assert.equal(saved.areas[2].pdf.page,2);
});
test('padrão novo no SQLite sem gravar nem substituir os ajustes explícitos',t=>{
 const p=temp(t);let db=openStore(p);try{assert.deepEqual(db.getPdfView(fp),{fit:'page',zoom:100});db.setPdfView(fp,{fit:'manual',zoom:100});}finally{db.close();}
 db=openStore(p);try{assert.deepEqual(db.getPdfView(fp),{fit:'manual',zoom:100});assert.deepEqual(db.getPdfView(fp2),{fit:'page',zoom:100});assert.ok(db.integrity());}finally{db.close();}
});
