'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const {DatabaseSync}=require('node:sqlite');
const {openStore,DEFAULTS}=require('../src/main/store.cjs');
const {createPdfService}=require('../src/main/pdf-service.cjs');
const {ORIGIN}=require('../src/main/security.cjs');
const fixture=path.join(__dirname,'../resources/fixtures/estudo_A.pdf');
function temp(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mr-lib-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir;}
function context(t,selected=[fixture]){
 const db=openStore(':memory:');t.after(()=>db.close());
 const frame={url:ORIGIN},wc={mainFrame:frame},win={webContents:wc,isDestroyed:()=>false},ev={sender:wc,senderFrame:frame};
 let count=0;const svc=createPdfService({showOpenDialog:async()=>{count++;return {canceled:false,filePaths:selected};}},()=>win,db);
 return {db,ev,svc,calls:()=>count};
}
test('biblioteca v4 persiste, desduplica, atualiza referência e não expõe caminho',t=>{
 const p=path.join(temp(t),'test.sqlite');let db=openStore(p);
 const a={fingerprint:'a'.repeat(64),title:'a.pdf',format:'pdf',path:fixture};
 const one=db.addLibrary(a);assert.deepEqual(Object.keys(one).sort(),['addedAt','format','id','title']);
 const two=db.addLibrary({...a,title:'b.pdf',path:path.join(path.dirname(fixture),'b.pdf')});assert.equal(one.id,two.id);assert.equal(db.listLibrary().length,1);
 db.close();db=openStore(p);try{assert.equal(db.listLibrary()[0].title,'b.pdf');assert.ok(db.getLibrary(one.id).path.endsWith('b.pdf'));assert.ok(db.removeLibrary(one.id));assert.equal(db.listLibrary().length,0);}finally{db.close();}
});
test('migração v3 preserva preferências, marcações, EPUB e backup original',t=>{
 const dir=temp(t),p=path.join(dir,'test.sqlite'),fp='b'.repeat(64);
 let db=openStore(p);db.initPreferences({...DEFAULTS,theme:'dark'});
 const doc=db.registerDocument({fingerprint:fp,title:'teste.pdf',format:'pdf'});
 const mark=db.addAnnotation({documentId:doc.id,type:'note',color:'green',anchor:{page:1,rects:[[0.1,0.1,0.2,0.2]]},quote:'',note:'Preservar',tag:'estudo'});
 const book=db.getEpubState(fp);db.setEpubState(fp,{...book,font:26});db.close();
 let raw=new DatabaseSync(p);raw.exec('DROP TABLE library; PRAGMA user_version=3');raw.close();
 db=openStore(p);try{assert.equal(db.getPreferences().theme,'dark');assert.equal(db.listAnnotations(doc.id)[0].id,mark);assert.equal(db.getEpubState(fp).font,26);assert.ok(db.integrity());assert.deepEqual(db.listLibrary(),[]);}finally{db.close();}
 const backups=fs.readdirSync(dir).filter(n=>n.includes('.pre-v4-'));assert.equal(backups.length,1);
 raw=new DatabaseSync(path.join(dir,backups[0]));try{assert.equal(raw.prepare('PRAGMA user_version').get().user_version,3);assert.equal(raw.prepare('SELECT count(*) n FROM annotations').get().n,1);}finally{raw.close();}
});
test('catálogo exige dados válidos e caminhos locais absolutos',t=>{
 const db=openStore(':memory:');t.after(()=>db.close());
 const valid={fingerprint:'a'.repeat(64),title:'a.pdf',format:'pdf',path:fixture};
 for(const patch of [{path:'relative.pdf'},{path:'\\\\server\\a.pdf'},{path:'//server/a.pdf'},{path:fixture+'.exe'},{fingerprint:'bad'},{format:'exe'}])assert.throws(()=>db.addLibrary({...valid,...patch}));
 assert.throws(()=>db.addLibrary({...valid,extra:1}));assert.throws(()=>db.getLibrary('bad'));assert.deepEqual(db.listLibrary(),[]);
});
test('IPC da biblioteca exige origem, lease e ID, sem caminho arbitrário',async t=>{
 const {svc,ev}=context(t);assert.equal(svc.listLibrary({}).ok,false);assert.equal(svc.addLibrary(ev,fixture).ok,false);assert.equal(svc.removeLibrary(ev,'bad').ok,false);assert.equal((await svc.openLibrary(ev,1,fixture)).ok,false);
 const opened=(await svc.open(ev,1)).value.files[0];assert.equal(svc.addLibrary({},opened.id).ok,false);assert.ok(svc.addLibrary(ev,opened.id).ok);svc.release(ev,opened.id);assert.equal(svc.addLibrary(ev,opened.id).ok,false);assert.equal(svc.listLibrary(ev).value.length,1);
});
test('reabertura por ID verifica conteúdo, sem seletor; exclusão só do catálogo',async t=>{
 const p=path.join(temp(t),'livro.pdf');fs.copyFileSync(fixture,p);const original=fs.readFileSync(p);
 const {svc,ev,db,calls}=context(t,[p]);const file=(await svc.open(ev,1)).value.files[0];const row=svc.addLibrary(ev,file.id).value;
 const mark=svc.addStudy(ev,file.id,{type:'note',color:'yellow',anchor:{page:1,rects:[[.1,.1,.2,.2]]},quote:'',note:'Nota',tag:''});assert.ok(mark.ok);
 svc.release(ev,file.id);const reopened=await svc.openLibrary(ev,1,row.id);assert.deepEqual(Buffer.from(reopened.value.files[0].bytes),original);assert.equal(calls(),1);assert.equal(svc.listStudy(ev,reopened.value.files[0].id).value[0].id,mark.value);
 svc.release(ev,reopened.value.files[0].id);
 fs.appendFileSync(p,'\nchanged');assert.equal((await svc.openLibrary(ev,1,row.id)).value.files.length,0);
 fs.unlinkSync(p);assert.equal((await svc.openLibrary(ev,1,row.id)).value.files.length,0);
 fs.writeFileSync(p,original);assert.ok(svc.removeLibrary(ev,row.id).value);assert.deepEqual(fs.readFileSync(p),original);assert.equal(db.notebookRows(10).length,1);
});
test('reabertura respeita cinco leases e não altera último diretório',async t=>{
 const {svc,ev,db}=context(t);const file=(await svc.open(ev,1)).value.files[0];const row=svc.addLibrary(ev,file.id).value;db.setPdfDirectory(path.dirname(fixture)+'-outro');
 for(let i=0;i<4;i++)assert.equal((await svc.openLibrary(ev,1,row.id)).value.files.length,1);
 assert.equal((await svc.openLibrary(ev,1,row.id)).value.files.length,0);assert.equal(db.getPdfDirectory(),path.dirname(fixture)+'-outro');
});
