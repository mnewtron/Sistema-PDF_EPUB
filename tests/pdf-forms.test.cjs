'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {validateJob,total,verifyFixture,createFormService}=require('../src/main/pdf-forms.cjs');
const {ORIGIN}=require('../src/main/security.cjs');
const root=path.resolve(__dirname,'..'),job=()=>({sample:'normal',mode:'fill',name:'Ação fictícia',quantity:'3',price:'12,35',checked:true,radio:'B',choice:'Consulta',extra:true,extraText:'Revisão'});
test('F7-04 cálculo em centavos',()=>{assert.equal(total('3','0,10'),'0.30');assert.equal(total('999','9999.99'),'9989990.01');});
test('F7-04 contrato fixo recusa caminhos e entradas inválidas',()=>{assert.deepEqual(validateJob(job()),job());for(const j of [{...job(),path:'x'},{...job(),name:''},{...job(),quantity:'0'},{...job(),price:'1e2'},{...job(),sample:'xfa'},{...job(),extra:false}])assert.throws(()=>validateJob(j));});
test('F7-04 verifica hashes das três amostras',()=>{for(const s of ['normal','active','xfa'])assert.doesNotThrow(()=>verifyFixture(root,s));});
function setup(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mr-form-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const frame={url:ORIGIN},wc={mainFrame:frame},e={sender:wc,senderFrame:frame},win={webContents:wc,isDestroyed:()=>false};
 let destination=path.join(dir,'out.pdf'),cancel=false,calls=0,saves=0,unavailable=false;
 const dialog={showSaveDialog:async()=>{saves++;return {canceled:cancel,filePath:destination};}};
 const service=createFormService({getWindow:()=>win,dialog,engine:()=>{if(unavailable)throw Error();return 'test';},run:async(_e,j)=>{calls++;return j.mode==='inspect'?{diagnosis:j.sample}:{bytes:Buffer.from('%PDF-1.3 test double'),total:'37.05'};}});
 return {service,e,dir,path:()=>destination,calls:()=>calls,saves:()=>saves,target:v=>destination=v,cancel:()=>cancel=true,unavailable:()=>unavailable=true};
}
test('F7-04 origem IPC não autorizada',async t=>{const x=setup(t);assert.equal((await x.service.form({},job())).ok,false);assert.equal(x.calls(),0);});
test('F7-04 diagnóstico sem salvamento',async t=>{const x=setup(t);for(const sample of ['normal','active','xfa'])assert.equal((await x.service.form(x.e,{...job(),sample,mode:'inspect'})).value.diagnosis,sample);assert.equal(x.saves(),0);});
test('F7-04 cancelamento sem saída',async t=>{const x=setup(t);x.cancel();assert.deepEqual(await x.service.form(x.e,job()),{ok:true,value:{canceled:true}});assert.equal(fs.existsSync(x.path()),false);assert.equal(x.calls(),0);});
test('F7-04 publicação exclusiva',async t=>{const x=setup(t);assert.equal((await x.service.form(x.e,job())).ok,true);const before=fs.readFileSync(x.path());assert.equal((await x.service.form(x.e,job())).ok,false);assert.deepEqual(fs.readFileSync(x.path()),before);});
test('F7-04 bloqueia destino interno e extensão incorreta',async t=>{const x=setup(t);x.target(path.join(root,'blocked.pdf'));assert.equal((await x.service.form(x.e,job())).ok,false);x.target(path.join(x.dir,'bad.txt'));assert.equal((await x.service.form(x.e,job())).ok,false);});
test('F7-04 runtime ausente',async t=>{const x=setup(t);x.unavailable();assert.equal((await x.service.form(x.e,job())).ok,false);assert.equal(x.calls(),0);});
