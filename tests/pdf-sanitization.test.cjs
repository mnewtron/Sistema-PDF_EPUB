'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {validateJob,verifyFixture,createSanitizationService}=require('../src/main/pdf-sanitization.cjs');
const {ORIGIN}=require('../src/main/security.cjs');
const root=path.resolve(__dirname,'..'),job=()=>({sample:'normal',mode:'sanitize',targets:[],confirmed:true});
test('F7-02 valida operações e seleção fixa',()=>{assert.deepEqual(validateJob(job()),job());assert.doesNotThrow(()=>validateJob({...job(),mode:'redact',targets:['p1','p2']}));});
test('F7-02 recusa caminho, bytes, campos extras ou confirmação ausente',()=>{for(const j of [{...job(),path:'x.pdf'},{...job(),bytes:[]},{...job(),confirmed:false},{...job(),sample:'x'}])assert.throws(()=>validateJob(j));});
test('F7-02 recusa tarja vazia, duplicada ou fora da amostra',()=>{for(const targets of [[],['p1','p1'],['p3']])assert.throws(()=>validateJob({...job(),mode:'redact',targets}));assert.throws(()=>validateJob({...job(),targets:['p1']}));});
test('F7-02 verifica os dois hashes fixos',()=>{assert.doesNotThrow(()=>verifyFixture(root,'normal'));assert.doesNotThrow(()=>verifyFixture(root,'signed'));});
function setup(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mr-sanitize-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const frame={url:ORIGIN},wc={mainFrame:frame},e={sender:wc,senderFrame:frame},win={webContents:wc,isDestroyed:()=>false};
 let destination=path.join(dir,'out.pdf'),cancel=false,calls=0,saves=0,unavailable=false,defer=null;
 const dialog={showSaveDialog:async()=>{saves++;return {canceled:cancel,filePath:destination};}};
 const bytes=Buffer.from('%PDF-1.3 test double');
 const service=createSanitizationService({getWindow:()=>win,dialog,engine:()=>{if(unavailable)throw Error();return 'test';},run:async(_exe,j)=>{calls++;if(defer)await defer;return j.sample==='signed'?{blocked:true}:{bytes};}});
 return {service,e,dir,path:()=>destination,calls:()=>calls,saves:()=>saves,target:v=>destination=v,cancel:()=>cancel=true,unavailable:()=>unavailable=true,defer:v=>defer=v};
}
test('F7-02 IPC rejeita origem não autorizada',async t=>{const x=setup(t);assert.equal((await x.service.sanitize({},job())).ok,false);assert.equal(x.calls(),0);});
test('F7-02 assinatura bloqueia antes de abrir salvamento',async t=>{const x=setup(t);const r=await x.service.sanitize(x.e,{...job(),sample:'signed'});assert.equal(r.ok,false);assert.match(r.error,/assinatura digital/);assert.equal(x.saves(),0);assert.equal(fs.existsSync(x.path()),false);});
test('F7-02 cancelamento não publica saída',async t=>{const x=setup(t);x.cancel();assert.deepEqual(await x.service.sanitize(x.e,job()),{ok:true,value:{canceled:true}});assert.equal(fs.existsSync(x.path()),false);});
test('F7-02 salva de modo exclusivo e bloqueia sobrescrita',async t=>{const x=setup(t);assert.equal((await x.service.sanitize(x.e,job())).ok,true);const before=fs.readFileSync(x.path());assert.equal((await x.service.sanitize(x.e,job())).ok,false);assert.deepEqual(fs.readFileSync(x.path()),before);});
test('F7-02 bloqueia destino interno e extensão incorreta',async t=>{const x=setup(t);x.target(path.join(root,'blocked.pdf'));assert.equal((await x.service.sanitize(x.e,job())).ok,false);x.target(path.join(x.dir,'bad.txt'));assert.equal((await x.service.sanitize(x.e,job())).ok,false);});
test('F7-02 runtime ausente falha fechado',async t=>{const x=setup(t);x.unavailable();assert.equal((await x.service.sanitize(x.e,job())).ok,false);assert.equal(x.saves(),0);});
test('F7-02 reset cancela e bloqueia operação concorrente',async t=>{const x=setup(t);let release;x.defer(new Promise(r=>release=r));const pending=x.service.sanitize(x.e,job());assert.equal((await x.service.sanitize(x.e,job())).ok,false);x.service.reset();release();assert.equal((await pending).ok,false);assert.equal(x.saves(),0);});
