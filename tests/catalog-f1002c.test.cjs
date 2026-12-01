'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {selectLibrary,selectHistory,matchesText,DEFAULT_LIBRARY_FILTER:F}=require('../src/renderer/catalog-filters.ts');
const {checkedFilter,filterRows,createNotebookService}=require('../src/main/notebook.cjs');
const {openStore}=require('../src/main/store.cjs'),{ORIGIN}=require('../src/main/security.cjs');
const rows=[{id:'1',title:'Livro 10.pdf',format:'pdf',addedAt:'2026-11-01T00:00:00Z'},{id:'2',title:'Álgebra 2.epub',format:'epub',addedAt:'2026-11-02T00:00:00Z'},{id:'3',title:'Livro 2.pdf',format:'pdf',addedAt:'2026-11-03T00:00:00Z'}];
const recent=(item,updatedAt)=>({...item,updatedAt,position:1,total:2});
const history=[recent(rows[1],'2026-11-05T00:00:00Z'),recent(rows[0],'2026-11-04T00:00:00Z')];
const catalog={'1':{id:'1',terms:'Revisão Ana Matemática',progress:history[1]},'2':{id:'2',terms:'Álgebra João',progress:history[0]},'3':{id:'3',terms:'Ciências',progress:null}};
const select=p=>selectLibrary(rows,catalog,{...F,...p}).map(r=>r.id);
const blank={documentId:'',color:'',type:'',tag:'',query:''};
function fixture(t){
 const db=openStore(':memory:');t.after(()=>db.close());
 const pdf=db.registerDocument({fingerprint:'a'.repeat(64),title:'A.pdf',format:'pdf'});
 const epub=db.registerDocument({fingerprint:'b'.repeat(64),title:'B.epub',format:'epub'});
 for(const [page,note] of [[1,'Revisão'],[3,'']])db.addAnnotation({documentId:pdf.id,type:'highlight',color:'yellow',anchor:{page,rects:[[.1,.1,.2,.2]]},quote:'Ação',note,tag:'Estudo'});
 db.changeEpubMarks('b'.repeat(64),{type:'add',mark:{type:'highlight',color:'green',anchor:{chapter:1,start:0,end:4},quote:'Ação',note:'Comentário EPUB',tag:'Estudo'}});
 return {db,pdf,epub,marks:db.notebookRows(2000)};
}
test('F10-02C busca combinada sem acentos e ordem de termos livre',()=>{assert.ok(matchesText('Álgebra e revisão','REVISAO algebra'));assert.deepEqual(select({query:'matematica ana'}),['1']);assert.deepEqual(select({query:'  '}),['1','2','3']);});
test('F10-02C formato e posição combinados',()=>{assert.deepEqual(select({format:'pdf',position:'recorded'}),['1']);assert.deepEqual(select({format:'pdf',position:'unrecorded'}),['3']);assert.deepEqual(select({format:'epub',position:'unrecorded'}),[]);});
test('F10-02C busca e formato se intersectam',()=>{assert.deepEqual(select({query:'algebra',format:'pdf'}),[]);assert.deepEqual(select({query:'algebra',format:'epub'}),['2']);});
test('F10-02C ordenação natural ascendente e descendente',()=>{assert.deepEqual(select({order:'name-asc'}),['2','3','1']);assert.deepEqual(select({order:'name-desc'}),['1','3','2']);});
test('F10-02C cadastro e última leitura, sem mutação',()=>{assert.deepEqual(select({order:'added'}),['3','2','1']);assert.deepEqual(select({order:'recent'}),['2','1','3']);assert.deepEqual(rows.map(x=>x.id),['1','2','3']);});
test('F10-02C busca histórico preserva ordem e objetos de posição',()=>{assert.deepEqual(selectHistory(history,'algebra','epub'),[history[0]]);assert.deepEqual(selectHistory(history,'livro 10','pdf'),[history[1]]);assert.deepEqual(selectHistory(history,'','all'),history);});
test('F10-02C filtro legado e formato PDF/EPUB no SQLite',t=>{const {marks}=fixture(t);assert.equal(filterRows(marks,blank).length,3);assert.equal(filterRows(marks,{...blank,sourceFormat:'pdf'}).length,2);assert.equal(filterRows(marks,{...blank,sourceFormat:'epub'}).length,1);});
test('F10-02C comentários, texto, etiqueta, cor e formato',t=>{const {marks}=fixture(t);assert.equal(filterRows(marks,{...blank,commented:true}).length,2);const r=filterRows(marks,{...blank,commented:true,sourceFormat:'epub',tag:'estudo',color:'green',query:'acao'});assert.equal(r.length,1);assert.equal(r[0].page,2);});
test('F10-02C posições crescentes/decrescentes preservam marcas',t=>{const {marks}=fixture(t);assert.deepEqual(filterRows(marks,{...blank,order:'page-asc'}).map(x=>x.page),[1,2,3]);assert.deepEqual(filterRows(marks,{...blank,order:'page-desc'}).map(x=>x.page),[3,2,1]);assert.deepEqual(marks.map(x=>x.page),[1,3,2]);});
test('F10-02C filtros IPC inválidos são rejeitados',()=>{for(const p of [{sourceFormat:'html'},{commented:'true'},{order:'random'},{path:'elsewhere'},{sourceFormat:null},{order:undefined}])assert.throws(()=>checkedFilter({...blank,...p}));assert.throws(()=>checkedFilter({}));});
test('F10-02C consulta e exportação filtradas coincidem e preservam fontes',async t=>{
 const {db,marks}=fixture(t),dir=await fs.mkdtemp(path.join(os.tmpdir(),'mr-f1002c-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const f=path.join(dir,'estudo.txt'),frame={url:ORIGIN},wc={mainFrame:frame},win={webContents:wc,isDestroyed:()=>false},e={sender:wc,senderFrame:frame};
 const svc=createNotebookService({store:db,getWindow:()=>win,getOpenDocuments:()=>new Map(),dialog:{showSaveDialog:async()=>({canceled:false,filePath:f})}});
 const filter={...blank,sourceFormat:'epub',commented:true,order:'page-desc'};
 const list=svc.list(e,filter);assert.equal(list.ok,true);assert.equal(list.value.rows.length,1);assert.equal(list.value.rows[0].lease,null);assert.equal(Object.hasOwn(list.value.rows[0],'anchor'),false);
 assert.equal(svc.list({},filter).ok,false);assert.equal(svc.list(e,{...filter,order:'bad'}).ok,false);
 const exported=await svc.export(e,filter,'txt');assert.equal(exported.value.count,list.value.rows.length);const text=await fs.readFile(f,'utf8');assert.match(text,/B\.epub — seção 2/);assert.match(text,/Comentário EPUB/);assert.doesNotMatch(text,/A\.pdf/);
 assert.equal((await svc.export(e,filter,'txt')).ok,false);assert.equal(await fs.readFile(f,'utf8'),text);assert.deepEqual(db.notebookRows(2000),marks);
});
test('F10-02C nenhum resultado não abre diálogo de exportação',async t=>{
 const {db}=fixture(t),frame={url:ORIGIN},wc={mainFrame:frame},win={webContents:wc,isDestroyed:()=>false},e={sender:wc,senderFrame:frame};let calls=0;
 const svc=createNotebookService({store:db,getWindow:()=>win,getOpenDocuments:()=>new Map(),dialog:{showSaveDialog:async()=>{calls++;return {canceled:true};}}});
 assert.equal((await svc.export(e,{...blank,query:'inexistente'},'txt')).ok,false);assert.equal(calls,0);
});
