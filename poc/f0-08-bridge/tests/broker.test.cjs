const test=require('node:test'),assert=require('node:assert/strict');
const {PassThrough}=require('node:stream'),{EventEmitter}=require('node:events');
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {createBroker,validRequest,validateResponse,saveExclusive}=require('../broker.cjs');
const good={v:1,op:'abrir_texto'};
const png=Buffer.from('89504e470d0a1a0a0000000d494844520000000100000001080200000000000000','hex').toString('base64');
const response={v:1,ok:true,op:'abrir_texto',edited:false,pages:[png,png],pdf:null,sha256:'1'.repeat(64),page2Preserved:true};
function fake(onStart){
 return (exe,args,opts)=>{
  assert.equal(opts.shell,false);assert.deepEqual(args,['-I','worker','engine']);
  const c=new EventEmitter();c.stdin=new PassThrough();c.stdout=new PassThrough();c.stderr=new PassThrough();
  c.kill=()=>{queueMicrotask(()=>c.emit('close',null));return true;};onStart(c);return c;
 };
}
const runWith=(fn,extra={})=>createBroker({python:'python',worker:'worker',engine:'engine',spawnFn:fake(fn),timeout:100,...extra});
test('strict commands and unexpected keys',()=>{
 assert.ok(validRequest(good));assert.ok(validRequest({v:1,op:'substituir_texto',text:'Status: APROVADO'}));
 for(const r of [null,[],{...good,v:2},{...good,path:'x'},{...good,op:'executar'},{v:1,op:'substituir_texto',text:'\n'},{v:1,op:'substituir_texto',text:'a'.repeat(81)}])assert.equal(validRequest(r),false);
});
test('response schema and PDF verification',()=>{
 assert.equal(validateResponse(response,'abrir_texto').ok,true);
 for(const r of [{...response,v:2},{...response,pages:['bad','bad']},{...response,page2Preserved:false},{...response,pdf:'x'},{...response,edited:true,op:'formatar',pdf:'eA=='}])assert.throws(()=>validateResponse(r,r.op));
});
test('fixed args and valid result',async()=>{
 const b=runWith(c=>queueMicrotask(()=>{c.stdout.write(JSON.stringify(response));c.emit('close',0);}));
 assert.equal((await b.run(good)).ok,true);assert.equal(b.busy(),false);
});
test('single outstanding request and cancel',async()=>{
 const b=runWith(()=>{});const first=b.run(good);assert.equal((await b.run(good)).ok,false);assert.equal(b.cancel(),true);assert.match((await first).error,/cancelada/);assert.equal(b.busy(),false);
});
test('timeout terminates child',async()=>{
 const b=runWith(()=>{},{timeout:10});assert.match((await b.run(good)).error,/Tempo limite/);assert.equal(b.busy(),false);
});
test('limit output',async()=>{
 const b=runWith(c=>queueMicrotask(()=>c.stdout.write(Buffer.alloc(100))),{outputLimit:50});
 assert.match((await b.run(good)).error,/limite/);
});
test('reject malformed response and child failure',async()=>{
 for(const [out,code] of [['not JSON',0],['{}',1]]){
  const b=runWith(c=>queueMicrotask(()=>{c.stdout.write(out);c.emit('close',code);}));
  assert.equal((await b.run(good)).ok,false);
 }
});
test('exclusive save refuses collision and invalid extension',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'test-05c-'));
 try{
  const f=path.join(dir,'copia.pdf'),d=Buffer.from('%PDF-test');
  await saveExclusive(f,d);await assert.rejects(saveExclusive(f,Buffer.from('other')),{code:'EEXIST'});
  assert.deepEqual(await fs.readFile(f),d);
  await assert.rejects(saveExclusive(path.join(dir,'x.exe'),d));
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
