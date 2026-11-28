'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const {openStore}=require('../src/main/store.cjs');
const {createPdfService}=require('../src/main/pdf-service.cjs');
const {ORIGIN}=require('../src/main/security.cjs');
const fixture=path.join(__dirname,'../resources/fixtures/estudo_A.pdf');
const ref={fingerprint:'c'.repeat(64),title:'a.pdf',format:'pdf',path:fixture};
function memory(t){const db=openStore(':memory:');t.after(()=>db.close());return db;}
function create(db,name){return db.changeLibraryOrganization({type:'create',name}).collections.at(-1).id;}
function favorite(db,id,enabled){return db.changeLibraryOrganization({type:'favorite',id,enabled});}
function member(db,id,collectionId,enabled){return db.changeLibraryOrganization({type:'membership',id,collectionId,enabled});}
test('biblioteca existente começa sem favoritos ou coleções e mantém a referência',t=>{
 const db=memory(t);const d=db.addLibrary(ref);assert.deepEqual(db.libraryOrganization(),{collections:[],favorites:[],memberships:{}});assert.equal(db.listLibrary()[0].id,d.id);
});
test('favoritos, múltiplas coleções e nomes persistem após fechar e reabrir SQLite',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mr303-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const p=path.join(dir,'db.sqlite');let db=openStore(p),d,a,b;
 try{d=db.addLibrary(ref).id;a=create(db,' Estudos  de TI ');b=create(db,'Leitura');favorite(db,d,true);member(db,d,a,true);member(db,d,b,true);member(db,d,b,true);assert.deepEqual(db.libraryOrganization().memberships[d],[a,b]);}finally{db.close();}
 db=openStore(p);try{assert.deepEqual(db.libraryOrganization(),{collections:[{id:a,name:'Estudos de TI'},{id:b,name:'Leitura'}],favorites:[d],memberships:{[d]:[a,b]}});assert.equal(db.addLibrary(ref).id,d);assert.deepEqual(db.libraryOrganization().memberships[d],[a,b]);}finally{db.close();}
});
test('coleções rejeitam duplicatas, controles, nomes vazios e operações inválidas',t=>{
 const db=memory(t),a=create(db,'Ação');
 for(const name of ['',' ','ação','Ação','A\nB','x'.repeat(81)])assert.throws(()=>create(db,name));
 assert.throws(()=>db.changeLibraryOrganization({type:'rename',id:a,name:'Ação',extra:1}));assert.equal(db.libraryOrganization().collections.length,1);
 db.changeLibraryOrganization({type:'rename',id:a,name:'Nova'});assert.equal(db.libraryOrganization().collections[0].name,'Nova');
});
test('exclusão de coleção remove só vínculos; favoritos e arquivos permanecem',t=>{
 const db=memory(t),d=db.addLibrary(ref).id,a=create(db,'A'),b=create(db,'B'),original=fs.readFileSync(fixture);
 favorite(db,d,true);member(db,d,a,true);member(db,d,b,true);db.changeLibraryOrganization({type:'delete',id:a});
 assert.deepEqual(db.libraryOrganization().memberships[d],[b]);assert.deepEqual(db.libraryOrganization().favorites,[d]);assert.equal(db.listLibrary().length,1);
 member(db,d,b,false);favorite(db,d,false);assert.deepEqual(db.libraryOrganization().memberships,{});assert.deepEqual(db.libraryOrganization().favorites,[]);assert.deepEqual(fs.readFileSync(fixture),original);
});
test('remoção de referência limpa vínculos sem alterar ajuste PDF ou marcações',t=>{
 const db=memory(t),d=db.addLibrary(ref).id,a=create(db,'A');favorite(db,d,true);member(db,d,a,true);
 const doc=db.registerDocument({fingerprint:ref.fingerprint,title:ref.title,format:'pdf'});
 db.addAnnotation({documentId:doc.id,type:'note',color:'green',anchor:{page:1,rects:[[.1,.1,.2,.2]]},quote:'',note:'Preservar',tag:''});
 db.setPdfView(ref.fingerprint,{fit:'width',zoom:100});assert.ok(db.removeLibrary(d));assert.deepEqual(db.libraryOrganization(),{collections:[{id:a,name:'A'}],favorites:[],memberships:{}});
 assert.equal(db.listAnnotations(doc.id).length,1);assert.equal(db.getPdfView(ref.fingerprint).fit,'width');
});
test('limites de coleções e vínculos, validação de IDs e tipos',t=>{
 const db=memory(t),d=db.addLibrary(ref).id,ids=[];for(let i=0;i<100;i++)ids.push(create(db,'Coleção '+i));
 assert.throws(()=>create(db,'Excesso'));for(let i=0;i<10;i++)member(db,d,ids[i],true);assert.throws(()=>member(db,d,ids[10],true));
 assert.throws(()=>favorite(db,'0'.repeat(36),true));assert.throws(()=>member(db,d,'0'.repeat(36),true));assert.throws(()=>favorite(db,d,'true'));assert.equal(db.libraryOrganization().memberships[d].length,10);
});
test('IPC de organização rejeita origem externa e argumentos indevidos',t=>{
 const db=memory(t),d=db.addLibrary(ref).id,frame={url:ORIGIN},wc={mainFrame:frame},win={webContents:wc,isDestroyed:()=>false},ev={sender:wc,senderFrame:frame};
 const svc=createPdfService({},()=>win,db);
 assert.equal(svc.libraryOrganization({}).ok,false);assert.equal(svc.libraryOrganization(ev,'extra').ok,false);assert.equal(svc.changeLibraryOrganization({}, {type:'favorite',id:d,enabled:true}).ok,false);
 assert.equal(svc.changeLibraryOrganization(ev,{type:'favorite',id:d,enabled:true}).ok,true);assert.deepEqual(svc.libraryOrganization(ev).value.favorites,[d]);assert.equal(svc.changeLibraryOrganization(ev,{type:'create',name:'A',path:fixture}).ok,false);
});
