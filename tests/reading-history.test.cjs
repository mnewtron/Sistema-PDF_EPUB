'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {openStore}=require('../src/main/store.cjs'),{createPdfService}=require('../src/main/pdf-service.cjs'),{lines,markdown,docx,printHtml,filterRows}=require('../src/main/notebook.cjs'),{ORIGIN}=require('../src/main/security.cjs');
const ref=(i,format='pdf')=>({fingerprint:i.toString(16).padStart(64,'0'),title:'Estudo '+i+'.'+format,format,path:path.resolve('estudo'+i+'.'+format)});
const mark={type:'highlight',color:'yellow',anchor:{chapter:2,start:0,end:4},quote:'Ação',note:'<teste>',tag:'Revisão'};
test('histórico por revisão, ordenado por último acesso e sem caminho público',t=>{
 const db=openStore(':memory:');t.after(()=>db.close());
 const first=db.saveReading(ref(1),2,10);db.saveReading(ref(2,'epub'),1,4);
 const next=db.saveReading(ref(1),4,10);assert.equal(first.id,next.id);
 assert.deepEqual(db.listHistory().map(x=>x.id),[first.id,db.listHistory()[1].id]);assert.equal(next.position,4);assert.equal(Object.hasOwn(next,'path'),false);assert.equal(Object.hasOwn(next,'fingerprint'),false);
 assert.equal(db.getHistory(next.id).path,ref(1).path);
});
test('histórico persiste após reiniciar e limpar não remove a biblioteca ou marcas',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mr-history-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const file=path.join(dir,'mr.sqlite'),lease=ref(15,'epub');
 let db=openStore(file);const entry=db.saveReading(lease,3,5);db.addLibrary(lease);db.changeEpubMarks(lease.fingerprint,{type:'add',mark});db.close();
 db=openStore(file);try{assert.deepEqual(db.listHistory(),[entry]);assert.equal(db.catalog()[0].progress.position,3);
  assert.equal(db.clearHistory(),true);assert.deepEqual(db.listHistory(),[]);assert.equal(db.listLibrary().length,1);assert.equal(db.listEpubMarks(lease.fingerprint).length,1);
 }finally{db.close();}
});
test('limites e payloads inválidos não alteram o histórico',t=>{
 const db=openStore(':memory:');t.after(()=>db.close());for(let i=0;i<105;i++)db.saveReading(ref(i),1,1);
 assert.equal(db.listHistory().length,100);assert.equal(db.readingFor(ref(0).fingerprint),null);
 for(const [p,n] of [[0,2],[3,2],[1,0],[1.2,3],[NaN,3],[1,1_000_001]])assert.throws(()=>db.saveReading(ref(1),p,n));
 assert.throws(()=>db.saveReading({...ref(1),path:'relative.pdf'},1,2));assert.equal(db.listHistory().length,100);
});
test('catálogo indexa metadados sem retornar capa, caminho ou fingerprint',t=>{
 const db=openStore(':memory:');t.after(()=>db.close());const lease=ref(1);const item=db.addLibrary(lease,{title:'Cálculo',author:'Ana',publisher:'Editora',date:'2026',language:'pt',subject:'matemática',cover:''});
 assert.deepEqual(db.catalog(),[{id:item.id,terms:'Cálculo Ana Editora matemática pt',progress:null}]);
});
test('IPC de leitura exige autorização e lease; reabertura rejeita revisão alterada',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mr-history-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const file=path.join(dir,'teste.pdf');fs.copyFileSync(path.resolve(__dirname,'../resources/fixtures/estudo_A.pdf'),file);
 const db=openStore(':memory:');t.after(()=>db.close());const frame={url:ORIGIN},wc={mainFrame:frame},win={webContents:wc,isDestroyed:()=>false},ev={sender:wc,senderFrame:frame};
 const svc=createPdfService({showOpenDialog:async()=>({canceled:false,filePaths:[file]})},()=>win,db);const f=(await svc.openDocuments(ev,1,'pdf')).value.files[0];
 assert.equal(svc.recordReading({},f.id,1,2).ok,false);assert.equal(svc.recordReading(ev,'fake',1,2).ok,false);
 const r=svc.recordReading(ev,f.id,2,2);assert.ok(r.ok);assert.ok(svc.release(ev,f.id).ok);assert.equal(svc.recordReading(ev,f.id,1,2).ok,false);
 assert.equal((await svc.openHistory(ev,1,r.value.id)).value.files.length,1);fs.appendFileSync(file,'changed');
 assert.equal((await svc.openHistory(ev,1,r.value.id)).value.files.length,0);assert.equal(svc.clearHistory({}).ok,false);
});
test('caderno reúne EPUB fechado, marcação legada, filtros e exportações sem HTML ativo',t=>{
 const db=openStore(':memory:');t.after(()=>db.close());const lease=ref(1,'epub');db.changeEpubMarks(lease.fingerprint,{type:'add',mark});
 let rows=db.notebookRows(10);assert.equal(rows[0].format,'epub');assert.match(rows[0].title,/reabra/);assert.equal(rows[0].page,3);
 db.registerDocument(lease.format==='epub'?{fingerprint:lease.fingerprint,title:lease.title,format:'epub'}:lease);
 rows=db.notebookRows(10);assert.equal(rows[0].title,lease.title);assert.equal(filterRows(rows,{documentId:'',color:'yellow',type:'highlight',tag:'revisao',query:'acao'}).length,1);
 assert.match(lines(rows).join('\n'),/seção 3/);assert.match(markdown(rows),/seção 3/);assert.ok(docx(rows).includes(Buffer.from('seção 3')));assert.doesNotMatch(printHtml(rows),/<teste>/);
});
