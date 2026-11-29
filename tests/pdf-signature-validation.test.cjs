'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {validateJob,validateReport,verifyCorpus,createSignatureValidationService}=require('../src/main/pdf-signature-validation.cjs');
const {ORIGIN}=require('../src/main/security.cjs');
const hashes=require('../src/main/security-lab/validation-inventory.json');
const root=path.resolve(__dirname,'..'),job=()=>({sample:'visual',save:false});
const report=()=>({sample:'visual',reference:'2026-11-29T15:00:00+00:00',sourceSha256:hashes['visual.pdf'],integrity:'absent',coverage:'none',certificate:'none',issuer:'none',fingerprint:'none',validFrom:'none',validUntil:'none',validity:'not-applicable',trust:'not-applicable',revocation:'not-applicable',timestamp:'absent',pades:'not-applicable',icp:'not-applicable',overall:'no-signature'});
test('F7-03B valida corpus fixo e nega caminho ou certificado',()=>{assert.deepEqual(validateJob(job()),job());for(const j of [{...job(),path:'x'},{...job(),cert:'x'},{...job(),sample:'other'},{...job(),save:'yes'}])assert.throws(()=>validateJob(j));});
test('F7-03B valida esquema e rejeita relatório desconhecido',()=>{assert.deepEqual(validateReport(report(),'visual'),report());for(const r of [{...report(),overall:'trusted'},{...report(),sourceSha256:'x'},{...report(),path:'x'},{...report(),reference:'now'}])assert.throws(()=>validateReport(r,'visual'));});
test('F7-03B verifica hashes de seis PDFs, raiz e LCR',()=>assert.doesNotThrow(()=>verifyCorpus(root)));
function setup(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mr-verify-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const frame={url:ORIGIN},wc={mainFrame:frame},e={sender:wc,senderFrame:frame},win={webContents:wc,isDestroyed:()=>false};
 let destination=path.join(dir,'out.json'),cancel=false,calls=0,saves=0,unavailable=false,defer=null;
 const dialog={showSaveDialog:async()=>{saves++;return {canceled:cancel,filePath:destination};}};
 const service=createSignatureValidationService({getWindow:()=>win,dialog,engine:()=>{if(unavailable)throw Error();return 'test';},run:async()=>{calls++;if(defer)await defer;return report();}});
 return {service,e,dir,path:()=>destination,calls:()=>calls,saves:()=>saves,target:v=>destination=v,cancel:()=>cancel=true,unavailable:()=>unavailable=true,defer:v=>defer=v};
}
test('F7-03B origem IPC não autorizada',async t=>{const x=setup(t);assert.equal((await x.service.validate({},job())).ok,false);assert.equal(x.calls(),0);});
test('F7-03B verificação sem salvar não abre diálogo',async t=>{const x=setup(t);assert.equal((await x.service.validate(x.e,job())).ok,true);assert.equal(x.saves(),0);});
test('F7-03B cancelamento evita saída e mantém relatório',async t=>{const x=setup(t);x.cancel();const r=await x.service.validate(x.e,{...job(),save:true});assert.equal(r.ok,true);assert.equal(r.value.canceled,true);assert.deepEqual(r.value.report,report());assert.equal(fs.existsSync(x.path()),false);});
test('F7-03B relatório JSON exclusivo e sobrescrita bloqueada',async t=>{const x=setup(t);assert.equal((await x.service.validate(x.e,{...job(),save:true})).ok,true);const before=fs.readFileSync(x.path());assert.equal(JSON.parse(before).scope,'laboratorio-sintetico-sem-validade-juridica');assert.equal((await x.service.validate(x.e,{...job(),save:true})).ok,false);assert.deepEqual(fs.readFileSync(x.path()),before);});
test('F7-03B bloqueia destino interno e extensão incorreta',async t=>{const x=setup(t);x.target(path.join(root,'blocked.json'));assert.equal((await x.service.validate(x.e,{...job(),save:true})).ok,false);x.target(path.join(x.dir,'bad.pdf'));assert.equal((await x.service.validate(x.e,{...job(),save:true})).ok,false);});
test('F7-03B runtime ausente falha fechado',async t=>{const x=setup(t);x.unavailable();assert.equal((await x.service.validate(x.e,job())).ok,false);assert.equal(x.calls(),0);});
test('F7-03B reset e concorrência',async t=>{const x=setup(t);let release;x.defer(new Promise(r=>release=r));const pending=x.service.validate(x.e,job());assert.equal((await x.service.validate(x.e,job())).ok,false);x.service.reset();release();assert.equal((await pending).ok,false);});
