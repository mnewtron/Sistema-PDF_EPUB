'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {validateJob,verifyFixture,createProtectionService}=require('../src/main/pdf-protection.cjs');
const {ORIGIN}=require('../src/main/security.cjs');
const root=path.resolve(__dirname,'..');
const job=()=>({userPassword:'MarcialDemo2026',userConfirmation:'MarcialDemo2026',ownerPassword:'MarcialOwner2026',ownerConfirmation:'MarcialOwner2026',permissions:{print:false,copy:false,modify:false,annotate:false}});
test('F7-01B valida senhas confirmadas e permissões booleanas',()=>assert.deepEqual(validateJob(job()),job()));
test('F7-01B recusa senha idêntica, curta, Unicode, nova linha ou não confirmada',()=>{for(const v of ['MarcialOwner2026','curta','senha-acentuação','senha-123456\n'])assert.throws(()=>validateJob({...job(),userPassword:v,userConfirmation:v}));assert.throws(()=>validateJob({...job(),userConfirmation:'different123'}));});
test('F7-01B recusa campo de arquivo e permissões inválidas',()=>{assert.throws(()=>validateJob({...job(),source:'x.pdf'}));assert.throws(()=>validateJob({...job(),permissions:{...job().permissions,copy:1}}));assert.throws(()=>validateJob({...job(),permissions:{...job().permissions,extra:true}}));});
test('F7-01B verifica hash fixo da amostra',()=>{assert.doesNotThrow(()=>verifyFixture(root));const t=fs.mkdtempSync(path.join(os.tmpdir(),'mr-protect-'));try{fs.mkdirSync(path.join(t,'resources','fixtures'),{recursive:true});fs.writeFileSync(path.join(t,'resources','fixtures','estudo_busca.pdf'),'alterado');assert.throws(()=>verifyFixture(t));}finally{fs.rmSync(t,{recursive:true,force:true});}});
function setup(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mr-protect-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const frame={url:ORIGIN},wc={mainFrame:frame},e={sender:wc,senderFrame:frame},win={webContents:wc,isDestroyed:()=>false};
 let destination=path.join(dir,'out.pdf'),cancel=false,calls=0,unavailable=false;
 const dialog={showSaveDialog:async()=>({canceled:cancel,filePath:destination})};
 const service=createProtectionService({getWindow:()=>win,dialog,engine:()=>{if(unavailable)throw Error();return 'test';},run:async()=>{calls++;return Buffer.from('%PDF-2.0 test double');}});
 return {service,e,dir,path:()=>destination,calls:()=>calls,target:v=>destination=v,cancel:()=>cancel=true,unavailable:()=>unavailable=true};
}
test('F7-01B IPC rejeita origem não autorizada e entrada inválida',async t=>{let x=setup(t);assert.equal((await x.service.protect({},job())).ok,false);assert.equal((await x.service.protect(x.e,{...job(),path:'x'})).ok,false);assert.equal(x.calls(),0);});
test('F7-01B cancelamento não inicia worker nem cria saída',async t=>{let x=setup(t);x.cancel();assert.deepEqual(await x.service.protect(x.e,job()),{ok:true,value:{canceled:true}});assert.equal(x.calls(),0);assert.equal(fs.existsSync(x.path()),false);});
test('F7-01B bloqueia runtime ausente',async t=>{let x=setup(t);x.unavailable();assert.equal((await x.service.protect(x.e,job())).ok,false);assert.equal(x.calls(),0);});
test('F7-01B salva exclusivamente e recusa sobrescrita',async t=>{let x=setup(t);assert.equal((await x.service.protect(x.e,job())).ok,true);const before=fs.readFileSync(x.path());assert.equal((await x.service.protect(x.e,job())).ok,false);assert.deepEqual(fs.readFileSync(x.path()),before);assert.equal(x.calls(),1);});
test('F7-01B bloqueia destino interno e extensão errada',async t=>{let x=setup(t);x.target(path.join(root,'blocked.pdf'));assert.equal((await x.service.protect(x.e,job())).ok,false);x.target(path.join(x.dir,'bad.txt'));assert.equal((await x.service.protect(x.e,job())).ok,false);assert.equal(x.calls(),0);});
