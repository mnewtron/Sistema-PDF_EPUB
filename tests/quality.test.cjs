'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {DatabaseSync,backup}=require('node:sqlite'),{openStore,DEFAULTS}=require('../src/main/store.cjs');
const {metricRow,median,percentile95,memorySummary,threshold,completeMedian,memoryDelta,baselineCycleValues}=require('../src/main/quality-model.cjs');
const {createPdfService,readPdf,MAX_FILE}=require('../src/main/pdf-service.cjs');
const {ORIGIN,assetKey}=require('../src/main/security.cjs');
test('mediana e p95 de 20 amostras pelo nearest rank',()=>{const xs=Array.from({length:20},(_,i)=>i+1);assert.equal(median(xs),10.5);assert.equal(percentile95(xs),19);assert.equal(median([]),null);});
test('agregação em MiB sem inventar private bytes em plataforma indisponível',()=>{const rows=[{memory:{workingSetSize:2048,privateBytes:1024},cpu:{percentCPUUsage:2}},{memory:{workingSetSize:1024},cpu:{percentCPUUsage:3}}];assert.deepEqual(metricRow(rows),{processes:2,workingSetMiB:3,privateMiB:null,cpuPercent:5});assert.equal(memorySummary([metricRow(rows)]).privateMiB,null);});
test('metas não aprovadas artificialmente; ausentes explicitamente identificadas',()=>{assert.equal(threshold(380,250).status,'ABOVE_TARGET');assert.equal(threshold(250,250).status,'WITHIN_TARGET');assert.equal(threshold(null,250).status,'NOT_MEASURED');});
test('backup SQLite online e restauração somente em banco sintético',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'mr-qa-sqlite-'));let primary,copy,source;
 try{const from=path.join(dir,'source.sqlite'),to=path.join(dir,'backup.sqlite');primary=openStore(from);primary.initPreferences({...DEFAULTS,theme:'dark'});primary.setEpubState('a'.repeat(64),{chapter:2,fraction:.5,font:20,family:'arial',paper:'sepia',margin:24,line:1.6,toc:true});
 source=new DatabaseSync(from,{readOnly:true});await backup(source,to);source.close();source=null;
 primary.savePreferences(DEFAULTS);copy=openStore(to);assert.equal(copy.getPreferences().theme,'dark');assert.equal(copy.getEpubState('a'.repeat(64)).chapter,2);assert.equal(copy.integrity(),true);assert.equal(primary.getPreferences().theme,'light');
 }finally{source?.close();copy?.close();primary?.close();await fs.rm(dir,{recursive:true,force:true});}
});
test('IPC limites, cinco leases compartilhadas e origem negada',async()=>{
 const store=openStore(':memory:'),frame={url:ORIGIN},wc={mainFrame:frame},win={webContents:wc,isDestroyed:()=>false},ev={senderFrame:frame,sender:wc};
 const root=path.join(__dirname,'../resources/fixtures'),p=path.join(root,'estudo_A.pdf');
 try{const service=createPdfService({showOpenDialog:async()=>({canceled:false,filePaths:[p]})},()=>win,store);
 for(const slots of [0,6,NaN,{},1.5])assert.equal((await service.openDocuments(ev,slots,'all')).ok,false);
 for(let i=0;i<5;i++)assert.equal((await service.openDocuments(ev,1,'all')).value.files.length,1);
 const over=await service.openDocuments(ev,1,'all');assert.equal(over.value.files.length,0);assert.equal(over.value.errors.length,1);
 assert.equal(service.release({senderFrame:{url:ORIGIN},sender:wc},'a'.repeat(36)).ok,false);service.reset();assert.equal((await service.openDocuments(ev,1,'all')).value.files.length,1);
 }finally{store.close();}
});
test('protocolo não aceita URLs externas, query, arquivos arbitrários',()=>{for(const u of ['https://app/assets/a.js','file:///tmp/a.js','marcialreader://app/assets/a.js?secret=1','marcialreader://app/src/main/main.cjs','marcialreader://app/pdf-assets/other/a.wasm'])assert.equal(assetKey(u),null);});
test('corpus PDF até 1000 páginas tem cabeçalho e permanece intacto',async()=>{for(const n of [100,500,1000]){const p=path.join(__dirname,'../resources/quality/benchmark_'+n+'.pdf');const b=await fs.readFile(p);assert.ok(b.toString('ascii').includes('/Count '+n+' '));assert.deepEqual(Buffer.from(await readPdf(p,MAX_FILE)),b);}});

test('mediana comparável somente se todas as cinco etapas foram medidas',()=>{assert.equal(completeMedian([1,2,3,4,5],5),3);assert.equal(completeMedian([1,2,3,4,null],5),null);assert.equal(completeMedian([1,2],5),null);assert.equal(completeMedian([1,2,3,4,-1],5),null);});
test('retenção reporta a diferença real e nunca converte ausência em zero',()=>{assert.equal(memoryDelta(514.39,440.15),74.24);assert.equal(memoryDelta(200,250),-50);assert.equal(memoryDelta(null,250),null);});
test('contador working set faltante em processo não reduz artificialmente o agregado',()=>{assert.equal(metricRow([{memory:{workingSetSize:2048}},{}]).workingSetMiB,null);assert.equal(metricRow([{memory:{workingSetSize:-1}}]).workingSetMiB,null);assert.equal(memorySummary([{workingSetMiB:3},{workingSetMiB:4},{workingSetMiB:null}]).workingSetMiB,null);});

test('cenário de estudo fica fora da mediana de memória dos ciclos SAD',()=>{const rows=[...Array.from({length:5},(_,i)=>({stage:'cycle_'+(i+1)+'_five_open',median:{workingSetMiB:i+1}})),{stage:'study_five_open',median:{workingSetMiB:900}},{stage:'cycle_1_closed',median:{workingSetMiB:2}},{stage:'study_closed',median:{workingSetMiB:800}}];assert.deepEqual(baselineCycleValues(rows,'open'),[1,2,3,4,5]);assert.deepEqual(baselineCycleValues(rows,'closed'),[2]);assert.equal(completeMedian(baselineCycleValues(rows,'open'),5),3);});

const {verifyRuntime}=require('../src/main/runtime-inventory.cjs');
const {createHash}=require('node:crypto');
const fixtureHash=b=>createHash('sha256').update(b).digest('hex');
async function runtimeCase(fn){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'mr-qa-runtime-'));
 const bytes=Buffer.from('license fixture');
 const manifest={files:[{name:'python/LICENSE.txt',bytes:bytes.length,sha256:fixtureHash(bytes),notice:true}]};
 try{await fs.mkdir(path.join(root,'python'));await fs.writeFile(path.join(root,'python/LICENSE.txt'),bytes);await fn(root,manifest,bytes);}
 finally{await fs.rm(root,{recursive:true,force:true});}
}
test('inventário privado: arquivo idêntico e licença registrada',()=>runtimeCase(async(root,m)=>{const r=verifyRuntime(root,m);assert.equal(r.status,'MATCH');assert.equal(r.matchingFiles,1);assert.equal(r.notices.length,1);}));
test('inventário privado rejeita arquivo alterado mesmo com tamanho idêntico',()=>runtimeCase(async(root,m,bytes)=>{await fs.writeFile(path.join(root,'python/LICENSE.txt'),Buffer.alloc(bytes.length));const r=verifyRuntime(root,m);assert.equal(r.status,'REVIEW_REQUIRED');assert.deepEqual(r.changed,['python/LICENSE.txt']);}));
test('inventário privado distingue arquivo ausente e inesperado',()=>runtimeCase(async(root,m)=>{await fs.rename(path.join(root,'python/LICENSE.txt'),path.join(root,'python/extra.txt'));const r=verifyRuntime(root,m);assert.equal(r.status,'REVIEW_REQUIRED');assert.deepEqual(r.missing,['python/LICENSE.txt']);assert.deepEqual(r.unexpected,['python/extra.txt']);}));
test('inventário privado rejeita entradas fora da raiz ou duplicadas',()=>runtimeCase(async(root,m)=>{assert.throws(()=>verifyRuntime(root,{files:[{...m.files[0],name:'python/../fora'}]}));assert.throws(()=>verifyRuntime(root,{files:[...m.files,...m.files]}));}));
