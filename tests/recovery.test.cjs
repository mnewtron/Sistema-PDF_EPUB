'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {openStore}=require('../src/main/store.cjs'),{writeBackup,verifyBackup,createRecoveryService}=require('../src/main/recovery.cjs'),{ORIGIN}=require('../src/main/security.cjs');
function fixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mr-recovery-'));let db;try{db=openStore(path.join(dir,'live.sqlite'));}catch(e){fs.rmSync(dir,{recursive:true,force:true,maxRetries:3,retryDelay:100});throw e;}t.after(()=>{try{db.close();}finally{fs.rmSync(dir,{recursive:true,force:true,maxRetries:3,retryDelay:100});}});return {dir,db};}
test('backup SQLite consistente com WAL ativo e dados de estudo, sem sobrescrever',t=>{
 const {dir,db}=fixture(t),f=path.join(dir,'backup.sqlite'),lease={fingerprint:'a'.repeat(64),title:'Livro.epub',format:'epub',path:path.resolve('Livro.epub')};
 const row=db.addLibrary(lease);db.changeLibraryOrganization({type:'favorite',id:row.id,enabled:true});db.saveReading(lease,2,4);
 db.changeEpubMarks(lease.fingerprint,{type:'add',mark:{type:'highlight',color:'yellow',anchor:{chapter:1,start:0,end:4},quote:'Ação',note:'Teste',tag:'Revisão'}});
 assert.ok(writeBackup(db,f)>0);assert.ok(verifyBackup(f)>0);const before=fs.readFileSync(f);assert.throws(()=>writeBackup(db,f));assert.deepEqual(fs.readFileSync(f),before);
 const copy=openStore(f);try{assert.equal(copy.listEpubMarks(lease.fingerprint)[0].note,'Teste');assert.equal(copy.libraryOrganization().favorites[0],row.id);assert.equal(copy.listHistory()[0].position,2);}finally{copy.close();}
});
test('backup inválido, extensão imprópria e destino relativo recusados',t=>{
 const {dir,db}=fixture(t),f=path.join(dir,'invalid.sqlite');fs.writeFileSync(f,Buffer.alloc(128));assert.throws(()=>verifyBackup(f));assert.throws(()=>writeBackup(db,path.join(dir,'document.pdf')));assert.throws(()=>writeBackup(db,'relative.sqlite'));
});
test('IPC de backup exige janela autorizada, suporta cancelamento e não recebe caminho',async t=>{
 const {dir,db}=fixture(t),f=path.join(dir,'backup.sqlite');let cancel=true;const frame={url:ORIGIN},wc={mainFrame:frame},win={webContents:wc,isDestroyed:()=>false},ev={sender:wc,senderFrame:frame};
 const service=createRecoveryService({getWindow:()=>win,store:db,dialog:{showSaveDialog:async()=>({canceled:cancel,filePath:f})}});
 assert.equal((await service({})).ok,false);assert.equal((await service(ev,f)).ok,false);assert.equal((await service(ev)).value.canceled,true);assert.equal(fs.existsSync(f),false);
 cancel=false;assert.equal((await service(ev)).ok,true);assert.equal((await service(ev)).ok,false);assert.ok(verifyBackup(f)>0);
});
