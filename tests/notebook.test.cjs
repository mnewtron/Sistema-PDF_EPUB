'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {openStore}=require('../src/main/store.cjs');
const {createNotebookService,filterRows,lines,markdown,docx,printHtml,writeNew}=require('../src/main/notebook.cjs');
const {createPdfService}=require('../src/main/pdf-service.cjs');
const {ORIGIN}=require('../src/main/security.cjs');
const empty={documentId:'',color:'',type:'',tag:'',query:''};
const mark=(doc,extra={})=>({documentId:doc.id,type:'highlight',color:'yellow',anchor:{page:2,rects:[[.1,.1,.2,.2]]},quote:'Ação & revisão',note:'Comentário <script>alert(1)</script>',tag:'Revisão',...extra});
function fixture(t){
 const db=openStore(':memory:');t.after(()=>db.close());
 const a=db.registerDocument({fingerprint:'a'.repeat(64),title:'A.pdf',format:'pdf'}),b=db.registerDocument({fingerprint:'b'.repeat(64),title:'B.pdf',format:'pdf'});
 db.addAnnotation(mark(a));db.addAnnotation(mark(b,{color:'green',type:'underline',quote:'Outro trecho',note:'',tag:'Estudo'}));
 const frame={url:ORIGIN},wc={mainFrame:frame},win={webContents:wc,isDestroyed:()=>false},e={sender:wc,senderFrame:frame};
 return {db,a,b,e,win};
}
test('consulta global por texto sem acento, filtros combinados e documento',t=>{
 const {db,a}=fixture(t),rows=db.notebookRows(2000);
 assert.equal(rows.length,2);assert.equal(filterRows(rows,{...empty,query:'ACAO',tag:'revisao',color:'yellow',type:'highlight',documentId:a.id}).length,1);
 assert.equal(filterRows(rows,{...empty,query:'outro',color:'yellow'}).length,0);
 assert.throws(()=>filterRows(rows,{...empty,path:'x'}));assert.throws(()=>filterRows(rows,{...empty,type:'invalid'}));
});
test('caderno inclui notas de PDFs fechados sem expor caminho e protege IPC',t=>{
 const {db,a,e,win}=fixture(t);
 const svc=createNotebookService({store:db,getWindow:()=>win,dialog:{},getOpenDocuments:()=>new Map([[a.id,'lease-a']])});
 assert.equal(svc.list({},empty).ok,false);
 const r=svc.list(e,empty);assert.equal(r.ok,true);
 assert.equal(r.value.rows[0].lease,'lease-a');assert.equal(r.value.rows[1].lease,null);assert.equal(Object.hasOwn(r.value.rows[0],'anchor'),false);assert.equal(r.value.tags.length,2);
});
test('relatórios preservam acentos e tratam conteúdo como texto literal',t=>{
 const {db}=fixture(t),rows=db.notebookRows(2000);
 assert.match(lines(rows).join('\n'),/Ação & revisão/);
 assert.doesNotMatch(markdown(rows),/<script>/);assert.doesNotMatch(printHtml(rows),/<script>/);
 assert.match(printHtml(rows),/&lt;script&gt;/);
 const b=docx(rows);assert.equal(b.readUInt32LE(0),0x04034b50);assert.ok(b.includes(Buffer.from('Ação &amp; revisão')));assert.ok(b.includes(Buffer.from('word/document.xml')));
});
test('exportação filtrada, cancelamento, nome existente e formato rejeitado',async t=>{
 const {db,e,win}=fixture(t),dir=await fs.mkdtemp(path.join(os.tmpdir(),'mr-note-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const file=path.join(dir,'report.txt');let cancel=false;
 const svc=createNotebookService({store:db,getWindow:()=>win,dialog:{showSaveDialog:async()=>({canceled:cancel,filePath:file})},getOpenDocuments:()=>new Map()});
 assert.equal((await svc.export({},empty,'txt')).ok,false);assert.equal((await svc.export(e,empty,'exe')).ok,false);
 const r=await svc.export(e,{...empty,color:'yellow'},'txt');assert.equal(r.value.count,1);
 const original=await fs.readFile(file);assert.match(original.toString(),/Ação/);assert.doesNotMatch(original.toString(),/Outro trecho/);
 assert.equal((await svc.export(e,empty,'txt')).ok,false);assert.deepEqual(await fs.readFile(file),original);
 cancel=true;assert.equal((await svc.export(e,empty,'txt')).value.canceled,true);
});
test('escrita exclusiva rejeita extensão e não sobrescreve original',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'mr-new-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));const file=path.join(dir,'file.pdf');
 await writeNew(file,Buffer.from('original'),'pdf');
 await assert.rejects(writeNew(file,Buffer.from('novo'),'pdf'),{code:'EEXIST'});
 await assert.rejects(writeNew(path.join(dir,'x.exe'),Buffer.from('a'),'pdf'));
 assert.equal(await fs.readFile(file,'utf8'),'original');
});
test('salvar cópia PDF exige lease autorizada e prefixo idêntico ao original',async t=>{
 const {db,e,win}=fixture(t),dir=await fs.mkdtemp(path.join(os.tmpdir(),'mr-copy-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const src=path.join(__dirname,'../resources/fixtures/estudo_A.pdf'),original=await fs.readFile(src);
 let output=src;
 const svc=createPdfService({showOpenDialog:async()=>({filePaths:[src]}),showSaveDialog:async()=>({filePath:output})},()=>win,db);
 const {value}=await svc.open(e,1);const id=value.files[0].id;
 assert.equal((await svc.saveAnnotatedCopy(e,id,new Uint8Array([1,2,3]))).ok,false);
 const bytes=Buffer.concat([original,Buffer.from('\n% synthetic test suffix\n')]);
 assert.equal((await svc.saveAnnotatedCopy({},id,bytes)).ok,false);
 assert.equal((await svc.saveAnnotatedCopy(e,id,bytes)).ok,false);assert.deepEqual(await fs.readFile(src),original);
 output=path.join(dir,'copy.pdf');assert.equal((await svc.saveAnnotatedCopy(e,id,bytes)).ok,true);assert.deepEqual(await fs.readFile(output),bytes);
 svc.release(e,id);assert.equal((await svc.saveAnnotatedCopy(e,id,bytes)).ok,false);
});
test('caderno pesquisa texto livre e exporta com tipo, cor, comentário e acentuação',t=>{
 const {db,a}=fixture(t);
 db.addAnnotation(mark(a,{type:'freetext',color:'red',anchor:{page:1,rects:[[.1,.1,.4,.2]],fontSize:24,pageSize:[612,792]},quote:'Correção de ação',note:'Revisar',tag:'Texto'}));
 const rows=filterRows(db.notebookRows(2000),{...empty,type:'freetext',color:'red',query:'correcao'});
 assert.equal(rows.length,1);assert.match(lines(rows).join('\n'),/Correção de ação/);assert.match(lines(rows).join('\n'),/Texto livre/);assert.match(markdown(rows),/Revisar/);assert.ok(docx(rows).includes(Buffer.from('Correção de ação')));assert.match(printHtml(rows),/Correção de ação/);
});
