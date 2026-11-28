'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {openStore}=require('../src/main/store.cjs'),{createPdfService}=require('../src/main/pdf-service.cjs'),{ORIGIN}=require('../src/main/security.cjs');
const {validQuote,highlightName}=require('../src/modules/epub/epub-marks.ts');
const hash='a'.repeat(64),other='b'.repeat(64);
const mark={type:'highlight',color:'yellow',anchor:{chapter:1,start:5,end:10},quote:'Ação!',note:'',tag:''};
const fixture=n=>path.join(__dirname,'../resources/fixtures',n);
function memory(t){const db=openStore(':memory:');t.after(()=>db.close());return db;}
const add=(db,h=hash,m=mark)=>db.changeEpubMarks(h,{type:'add',mark:m});
test('EPUB ancora por offsets UTF-16 e valida trecho exato, inclusive acentos e emoji',()=>{
 const text='abc Ação 🐱 fim',a={chapter:0,start:4,end:11};assert.equal(validQuote(text,a,'Ação 🐱'),true);
 assert.equal(validQuote(text,a,'Ação 🐶'),false);assert.equal(validQuote(text,{...a,end:99},'Ação 🐱'),false);
 assert.equal(validQuote('   ',{chapter:0,start:0,end:3},'   '),false);assert.equal(validQuote('a'.repeat(8001),{chapter:0,start:0,end:8001},'a'.repeat(8001)),false);
 assert.equal(highlightName('underline','green'),'mr-epub-underline-green');
});
test('marcações EPUB são independentes por revisão e ordenadas por capítulo/offset',t=>{
 const db=memory(t);assert.deepEqual(db.listEpubMarks(hash),[]);add(db);add(db,hash,{...mark,anchor:{chapter:0,start:1,end:6},type:'underline',color:'green'});add(db,other,{...mark,type:'strikeout',color:'purple'});
 assert.equal(db.listEpubMarks(hash)[0].anchor.chapter,0);assert.equal(db.listEpubMarks(hash).length,2);assert.equal(db.listEpubMarks(other)[0].type,'strikeout');
});
test('EPUB edita comentário, etiqueta e cor sem mover trechos; exclusão individual',t=>{
 const db=memory(t),[m]=add(db);add(db,other);const edit={note:'Anotação\ncom acento',tag:'estudo',color:'blue'};
 assert.deepEqual(db.changeEpubMarks(hash,{type:'edit',id:m.id,edit})[0],{...m,...edit});assert.throws(()=>db.changeEpubMarks(other,{type:'remove',id:m.id}));assert.deepEqual(db.changeEpubMarks(hash,{type:'remove',id:m.id}),[]);assert.equal(db.listEpubMarks(other).length,1);
});
test('EPUB rejeita localizadores, tipos, cores, tamanho e objeto extra inválidos',t=>{
 const db=memory(t);for(const value of [{...mark,type:'freehand'},{...mark,color:'red'},{...mark,quote:'errado'},{...mark,anchor:{...mark.anchor,chapter:1000}},{...mark,anchor:{...mark.anchor,start:-1}},{...mark,anchor:{...mark.anchor,end:13_000_001}},{...mark,note:'x'.repeat(4001)},{...mark,tag:'x'.repeat(121)},{...mark,file:'test'},{...mark,quote:'     '}])assert.throws(()=>add(db,hash,value));
 assert.deepEqual(db.listEpubMarks(hash),[]);assert.throws(()=>add(db,'not-a-hash'));
});
test('EPUB limite 500 e edição inválida deixa dados intactos',t=>{
 const db=memory(t);for(let i=0;i<500;i++)add(db);assert.throws(()=>add(db));const marks=db.listEpubMarks(hash);assert.throws(()=>db.changeEpubMarks(hash,{type:'edit',id:marks[0].id,edit:{color:'yellow',note:'a',tag:'b',anchor:mark.anchor}}));assert.deepEqual(db.listEpubMarks(hash),marks);
});
test('marcações persistem após fechar/reabrir SQLite; preferências e PDF não alterados',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mr-epubmarks-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const p=path.join(dir,'db.sqlite');let db=openStore(p),stored,pdf;
 try{stored=add(db);pdf=db.registerDocument({fingerprint:other,title:'estudo.pdf',format:'pdf'});db.addAnnotation({documentId:pdf.id,type:'note',color:'green',anchor:{page:1,rects:[[.1,.1,.2,.2]]},quote:'',note:'PDF',tag:''});db.setPdfView(other,{fit:'width',zoom:100});}finally{db.close();}
 db=openStore(p);try{assert.deepEqual(db.listEpubMarks(hash),stored);assert.equal(db.listAnnotations(pdf.id)[0].note,'PDF');assert.equal(db.getPdfView(other).fit,'width');assert.equal(db.integrity(),true);}finally{db.close();}
});
test('IPC EPUB exige autorização e concessão ativa do EPUB correto; original intacto',async t=>{
 const db=memory(t),p=fixture('MarcialReader_teste_epub2.epub'),before=fs.readFileSync(p);
 const frame={url:ORIGIN},wc={mainFrame:frame},win={webContents:wc,isDestroyed:()=>false},ev={sender:wc,senderFrame:frame};
 const svc=createPdfService({showOpenDialog:async()=>({canceled:false,filePaths:[p,fixture('estudo_A.pdf')]})},()=>win,db);
 const [book,pdf]=(await svc.openDocuments(ev,5,'all')).value.files;
 for(const id of [pdf.id,'fake'])assert.equal(svc.listEpubMarks(ev,id).ok,false);
 assert.equal(svc.listEpubMarks({},book.id).ok,false);assert.equal(svc.listEpubMarks(ev,book.id,'extra').ok,false);assert.equal(svc.changeEpubMarks({},book.id,{type:'add',mark}).ok,false);
 assert.equal(svc.changeEpubMarks(ev,book.id,{type:'add',mark}).ok,true);const row=svc.listEpubMarks(ev,book.id).value;
 svc.release(ev,book.id);assert.equal(svc.listEpubMarks(ev,book.id).ok,false);const reopened=(await svc.openDocuments(ev,2,'all')).value.files[0];
 assert.deepEqual(svc.listEpubMarks(ev,reopened.id).value,row);assert.deepEqual(fs.readFileSync(p),before);
});
