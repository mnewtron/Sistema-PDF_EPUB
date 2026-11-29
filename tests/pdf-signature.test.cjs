'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {validateJob,createSignatureService}=require('../src/main/pdf-signature.cjs');
const {ORIGIN}=require('../src/main/security.cjs');
const root=path.resolve(__dirname,'..'),job=()=>({mode:'visual',confirmed:true});
test('F7-03A modalidades fixas e confirmação',()=>{assert.deepEqual(validateJob(job()),job());assert.doesNotThrow(()=>validateJob({mode:'digital',confirmed:true}));assert.throws(()=>validateJob({...job(),confirmed:false}));});
test('F7-03A bloqueia caminho certificado identidade e modo desconhecido',()=>{for(const j of [{...job(),path:'x'}, {...job(),certificate:'x'}, {...job(),name:'x'}, {...job(),mode:'x'}])assert.throws(()=>validateJob(j));});
function setup(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mr-sign-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const frame={url:ORIGIN},wc={mainFrame:frame},e={sender:wc,senderFrame:frame},win={webContents:wc,isDestroyed:()=>false};
 let destination=path.join(dir,'out.pdf'),cancel=false,calls=0,unavailable=false,defer=null;
 const dialog={showSaveDialog:async()=>({canceled:cancel,filePath:destination})};
 const service=createSignatureService({getWindow:()=>win,dialog,engine:()=>{if(unavailable)throw Error();return 'test';},run:async()=>{calls++;if(defer)await defer;return {bytes:Buffer.from('%PDF-1.3 test double')};}});
 return {service,e,dir,path:()=>destination,calls:()=>calls,target:v=>destination=v,cancel:()=>cancel=true,unavailable:()=>unavailable=true,defer:v=>defer=v};
}
test('F7-03A origem IPC não autorizada',async t=>{const x=setup(t);assert.equal((await x.service.sign({},job())).ok,false);assert.equal(x.calls(),0);});
test('F7-03A cancelamento evita criar saída ou chave',async t=>{const x=setup(t);x.cancel();assert.deepEqual(await x.service.sign(x.e,job()),{ok:true,value:{canceled:true}});assert.equal(fs.existsSync(x.path()),false);assert.equal(x.calls(),0);});
test('F7-03A salva exclusivamente e bloqueia sobrescrita',async t=>{const x=setup(t);assert.equal((await x.service.sign(x.e,job())).ok,true);const before=fs.readFileSync(x.path());assert.equal((await x.service.sign(x.e,job())).ok,false);assert.deepEqual(fs.readFileSync(x.path()),before);});
test('F7-03A destino interno ou extensão errada bloqueados',async t=>{const x=setup(t);x.target(path.join(root,'blocked.pdf'));assert.equal((await x.service.sign(x.e,job())).ok,false);x.target(path.join(x.dir,'bad.txt'));assert.equal((await x.service.sign(x.e,job())).ok,false);assert.equal(x.calls(),0);});
test('F7-03A exige runtime íntegro',async t=>{const x=setup(t);x.unavailable();assert.equal((await x.service.sign(x.e,job())).ok,false);assert.equal(x.calls(),0);});
test('F7-03A reset cancela operação concorrente',async t=>{const x=setup(t);let release;x.defer(new Promise(r=>release=r));const pending=x.service.sign(x.e,job());await new Promise(r=>setImmediate(r));assert.equal((await x.service.sign(x.e,job())).ok,false);x.service.reset();release();assert.equal((await pending).ok,false);assert.equal(fs.existsSync(x.path()),false);});
