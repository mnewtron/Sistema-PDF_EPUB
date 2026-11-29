'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {PINS,inventory,sameSecurityInventory}=require('../src/main/quality-security-inventory.cjs');
const {FIXTURES,OUTPUTS,EXPECTED,fixtureSnapshot,unchanged,stepsComplete,outputSnapshot}=require('../src/main/quality-phase7-report.cjs');
const {corpus}=require('../src/main/pdf-pipeline.cjs');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function temp(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mr-f706-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir;}
function write(root,name,b){const f=path.join(root,name);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,b);return {name,bytes:Buffer.byteLength(b),sha256:hash(b)};}
function runtime(r){
 const files={},licenses=[],wheels={};
 function put(n,b){files[n]=write(r,n,b).sha256;}
 put('Scripts/python.exe','fake synthetic runtime');
 for(const [n,v] of Object.entries(PINS)){
  const l='Lib/site-packages/'+n+'-'+v+'.dist-info/licenses/LICENSE',w=n+'-'+v+'-py3-none-any.whl';put(l,'license '+n);licenses.push(l);put('wheelhouse/'+w,'wheel '+n);wheels[w]=files['wheelhouse/'+w];
 }
 const m={versions:{...PINS},files,licenses,wheels};write(r,'inventory.json',JSON.stringify(m));return m;
}
function reportOutputs(r){
 for(const n of OUTPUTS)write(r,n,'synthetic');
 for(const preset of ['rotate-compress','compress-text']){
  const dir=path.join(r,'pipeline-'+preset);
  const rows=Object.keys(corpus).map(sample=>{
   const [,sourceSha256,diagnosis]=corpus[sample],expected=diagnosis==='normal'?['MR_'+sample+'.pdf',...(preset==='compress-text'?['MR_'+sample+'.txt']:[])]:[];
   return {sample,sourceSha256,diagnosis,status:diagnosis==='normal'?'done':'blocked',expected,outputs:expected.map(n=>write(dir,n,'synthetic '+n))};
  });
  write(dir,'MR_pipeline_relatorio.json',JSON.stringify({version:1,pipeline:preset,status:'done',originalsPreserved:true,rows}));
 }
}
test('F7-06 verifica 32 cenários, prefixos e tempos',()=>{const s=Object.entries(EXPECTED).flatMap(([p,n])=>Array.from({length:n},(_,i)=>({id:p+'_'+i,pass:true,ms:0})));assert.equal(s.length,32);assert.equal(stepsComplete(s),true);assert.equal(stepsComplete(s.slice(1)),false);assert.equal(stepsComplete([...s.slice(1),s[1]]),false);assert.equal(stepsComplete(s.map((x,i)=>i?x:{...x,pass:false})),false);assert.equal(stepsComplete(s.map((x,i)=>i?x:{...x,ms:null})),false);});
test('F7-06 preserva 18 originais e detecta alteração',t=>{const r=temp(t);for(const n of FIXTURES)write(r,n,n);const s=fixtureSnapshot(r);assert.equal(s.length,18);assert.equal(unchanged(r,s),true);write(r,FIXTURES[0],'alterado');assert.equal(unchanged(r,s),false);});
test('F7-06 inventaria 16 saídas e verifica dois relatórios',t=>{const r=temp(t);reportOutputs(r);const o=outputSnapshot(r);assert.equal(o.outputs.length,16);assert.equal(o.pipelines.length,2);assert.ok(o.pipelines.every(p=>p.hashesVerified&&p.blocked===3));});
test('F7-06 rejeita adulteração de saída de lote',t=>{const r=temp(t);reportOutputs(r);write(r,'pipeline-compress-text/MR_estudo.txt','alterado');assert.throws(()=>outputSnapshot(r),/Hash/);});
test('F7-06 rejeita saídas extras de incompatíveis',t=>{const r=temp(t);reportOutputs(r);write(r,'pipeline-rotate-compress/MR_xfa.pdf','extra');assert.throws(()=>outputSnapshot(r),/inesperados/);});
test('F7-06 rejeita relatório com diagnóstico alterado',t=>{const r=temp(t);reportOutputs(r);const n='pipeline-compress-text/MR_pipeline_relatorio.json',m=JSON.parse(fs.readFileSync(path.join(r,n)));m.rows[2].status='done';write(r,n,JSON.stringify(m));assert.throws(()=>outputSnapshot(r),/Estado/);});
test('F7-06 inventário de segurança com quatro wheels e licenças',t=>{const r=temp(t);runtime(r);const a=inventory(r);assert.equal(a.status,'MATCH');assert.equal(a.matchingFiles,9);assert.equal(a.wheels.length,4);assert.equal(a.licenses.length,4);assert.equal(sameSecurityInventory(a,inventory(r)),true);});
test('F7-06 mudança ou arquivo adicional no runtime detectado',t=>{const r=temp(t);runtime(r);const a=inventory(r);write(r,'Scripts/python.exe','mudança');assert.equal(inventory(r).status,'REVIEW_REQUIRED');assert.equal(sameSecurityInventory(a,inventory(r)),false);runtime(r);write(r,'unexpected.txt','x');assert.equal(inventory(r).status,'REVIEW_REQUIRED');});
test('F7-06 licenças ausentes e versão incorreta bloqueadas',t=>{const r=temp(t),m=runtime(r);m.licenses=[];write(r,'inventory.json',JSON.stringify(m));assert.equal(inventory(r).status,'REVIEW_REQUIRED');m.versions.pypdf='0';write(r,'inventory.json',JSON.stringify(m));assert.equal(inventory(r).status,'REVIEW_REQUIRED');});
test('F7-06 rejeita manifestos com caminho relativo e runtime ausente',t=>{const r=temp(t),m=runtime(r);m.files['../outside']=hash('x');write(r,'inventory.json',JSON.stringify(m));assert.equal(inventory(r).status,'REVIEW_REQUIRED');assert.equal(inventory(null).status,'REVIEW_REQUIRED');});
const {collectionComplete}=require('../src/main/quality-phase7-report.cjs');
function collection(quick=false){
 const group=n=>({complete:true,steps:Array(n).fill({pass:true})}),trials=quick?1:5;
 return {version:'F7-06',quick,errors:[],buildUnchanged:true,lockUnchanged:true,securityInventory:{unchanged:true},ocrInventory:{unchanged:true},runtimeInventoryApproved:true,runtimeInventoryFinal:{privateRuntime:{status:'MATCH'}},audit:{status:'COMPLETED'},pdfaSample:{profile:'2b'},startupTrials:Array(trials).fill({complete:true,ms:100}),benchmark:{version:'F7-06',quick,complete:true,checks:Array.from({length:16},(_,i)=>({id:String(i),pass:true})),openings:Array(quick?4:20).fill({kind:'pdf'}),cycles:Array(trials).fill({}),study:group(6),phase4:group(6),phase5:group(13),phase6:group(35),phase7:{complete:true,steps:Object.entries(EXPECTED).flatMap(([p,n])=>Array.from({length:n},(_,i)=>({id:p+'_'+i,pass:true,ms:0}))),fixtures:Array(18).fill({}),outputs:Array(16).fill({}),originalsUnchanged:true,pipelines:[{hashesVerified:true},{hashesVerified:true}]},memory:['phase7_before','phase7_after','phase7_closed'].map(stage=>({stage,samples:[{},{},{}]}))}};
}
test('F7-06 gate integral exige auditoria concluída e inventários/build estáveis',()=>{const r=collection();assert.equal(collectionComplete(r),true);for(const bad of [{...r,audit:{status:'ERROR'}},{...r,securityInventory:{unchanged:false}},{...r,buildUnchanged:false},{...r,lockUnchanged:false},{...r,startupTrials:[]},{...r,quick:true}])assert.equal(collectionComplete(bad),false);});
test('F7-06 gate distingue coleta rápida e rejeita cenários ou memória incompletos',()=>{const r=collection(true);r.audit.status='NOT_RUN';assert.equal(collectionComplete(r),true);r.benchmark.phase7.steps.pop();assert.equal(collectionComplete(r),false);const x=collection();x.benchmark.memory.pop();assert.equal(collectionComplete(x),false);});
