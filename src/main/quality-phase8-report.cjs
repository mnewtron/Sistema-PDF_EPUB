'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {round,median,percentile95}=require('./quality-model.cjs'),{stamp}=require('./quality-phase6-report.cjs');
const {collectionComplete:phase7Complete}=require('./quality-phase7-report.cjs'),{sameAiInventory}=require('./quality-ai-inventory.cjs');
const {CORPUS}=require('./ai-local.cjs'),{TASKS}=require('./ai-generative.cjs'),{STUDY,studyResult}=require('./ai-study.cjs'),{tasks,build}=require('./ai-materials.cjs');
const FIXTURES=Object.freeze(['estudo_A.pdf','estudo_B.pdf','MarcialReader_teste_epub3.epub','estudo_impressao_bloqueada.pdf']);
const OUTPUTS=Object.freeze(['estudo-ia.txt','material-f804.json','material-f804.txt']);
const GROUPS=Object.freeze([['quality-ai-local.cjs','runAiChecks','f801',4],['quality-ai-semantic.cjs','runSemanticChecks','f802',5],['quality-ai-generative.cjs','runGenerativeChecks','f803a',4],['quality-ai-study.cjs','runStudyChecks','f803b',6],['quality-ai-materials.cjs','runMaterialChecks','f804',6],['quality-ai-index.cjs','runIndexChecks','f805',6]]);
const CHECKS=Object.freeze(['phase8_workload','phase8_originals_unchanged','phase8_outputs_verified','phase8_inferences_verified']);
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const ms=x=>Number.isFinite(x)&&x>=0&&x<=120000;
function fixtureSnapshot(root){return FIXTURES.map(n=>stamp(root,n));}
function unchanged(root,before){try{return JSON.stringify(before)===JSON.stringify(fixtureSnapshot(root));}catch{return false;}}
function stepsComplete(rows){return Array.isArray(rows)&&rows.length===31&&new Set(rows.map(r=>r.id)).size===31&&rows.every(r=>r.pass===true&&Number.isFinite(r.ms)&&r.ms>=0)&&GROUPS.every(([, ,p,n])=>rows.filter(r=>r.id.startsWith(p+'_')).length===n);}
function outputSnapshot(profile){
 const rows=OUTPUTS.map(n=>stamp(profile,n));
 const read=n=>fs.readFileSync(path.join(profile,n),'utf8');
 const study=read(OUTPUTS[0]),txt=read(OUTPUTS[2]),data=JSON.parse(read(OUTPUTS[1]));
 const source=CORPUS[0];
 if(!study.includes('Evaporation converts liquid water into vapor.')||!study.includes(CORPUS[1].reference)||!study.includes('A evaporação transforma água líquida em vapor.'))throw Error('Exportação de estudo divergente.');
 if(data.version!==1||data.kind!=='map'||data.reviewed!==true||data.status!=='editado-pelo-usuario'||JSON.stringify(data.source)!==JSON.stringify(source)||data.fields?.length!==4||data.fields[0].original!=='Fotossíntese'||data.fields[0].value!=='Fotossíntese revisada'||data.fields[0].edited!==true||!txt.includes('Fotossíntese revisada')||!txt.includes(source.reference)||!txt.includes(source.text)||!txt.includes(data.generatedText))throw Error('Exportações de materiais divergentes.');
 if(data.fields.slice(1).some(f=>f.edited!==false||f.original!==f.value)||!data.fields.slice(1).every(f=>data.generatedText.includes(f.value)))throw Error('Ramos divergentes.');
 return rows;
}
function inferencePlan(){return [
 ...TASKS.map(t=>({id:'A:'+t.id,row:t.row,method:'aiGenRun',job:{version:1,id:t.id},task:t})),
 ...STUDY.map(t=>({id:'B:'+t.id,row:t.row,method:'aiStudyRun',job:{version:1,row:t.row,mode:t.mode,query:t.mode==='qa'?t.question:''},task:t})),
 ...tasks.map(t=>({id:'M:'+t.kind+'-'+t.row,row:t.row,method:'aiMaterialRun',job:{version:1,row:t.row,kind:t.kind},task:t}))
];}
function verifyResponse(p,r,wallMs){
 assert.equal(r.ok,true,'Inferência local reprovada.');
 const v=r.value,s=CORPUS[p.row];assert.equal(v.model,require('./ai-gen-lab/model.json').model);assert.equal(v.version,1);assert.equal(v.source.document,s.document);assert.equal(v.source.title,s.title);assert.equal(v.source.reference,s.reference);assert.ok(ms(v.elapsedMs)&&ms(wallMs));
 let output;
 if(p.method==='aiGenRun'){assert.equal(v.id,p.task.id);assert.equal(v.answer.normalize('NFC').toLowerCase().replace(/[.!]$/,''),p.task.expected);assert.equal(v.source.text,s.text);output=v.answer;}
 else if(p.method==='aiStudyRun'){const validated=studyResult(p.task,v.answer+' [end of text]',v.elapsedMs,v.model);assert.equal(v.kind,'answer');assert.equal(v.row,p.row);assert.equal(v.mode,p.task.mode);assert.deepEqual(v.source,validated.source);assert.deepEqual(v.fields,validated.fields);output=v.answer;}
 else{const validated=studyResult(p.task.study,v.generatedText+' [end of text]',v.elapsedMs,v.model),expected=build(p.task,validated,v.id);assert.equal(v.kind,p.task.kind);assert.equal(v.row,p.row);assert.deepEqual(v.fields,expected.fields);assert.deepEqual(v.source,expected.source);output=v.generatedText;}
 return {id:p.id,pass:true,reference:s.reference,elapsedMs:v.elapsedMs,wallMs,outputSha256:hash(output)};
}
function inferenceComplete(rows){
 const plan=inferencePlan();
 return Array.isArray(rows)&&rows.length===plan.length&&rows.every((r,i)=>r.id===plan[i].id&&r.pass===true&&r.reference===CORPUS[plan[i].row].reference&&ms(r.elapsedMs)&&ms(r.wallMs)&&/^[a-f0-9]{64}$/.test(r.outputSha256));
}
function timing(rows){return Object.fromEntries(['A','B','M'].map(prefix=>{const r=rows.filter(x=>x.id.startsWith(prefix+':'));return [prefix,{count:r.length,medianMs:median(r.map(x=>x.wallMs)),p95Ms:percentile95(r.map(x=>x.wallMs)),maxMs:r.length?Math.max(...r.map(x=>x.wallMs)):null}];}));}
async function runPhase8Quality({report,fixtures,profile,run,expect,click,present,dialog,closeAll,memory,progress,sleep,quick}){
 const phase=report.phase8,oldOpen=dialog.showOpenDialog,oldSave=dialog.showSaveDialog;
 async function check(id,fn){const start=performance.now();try{await fn();phase.steps.push({id,pass:true,ms:round(performance.now()-start)});progress('fase8 '+id+' OK');}catch{phase.steps.push({id,pass:false,ms:round(performance.now()-start)});throw Error('Cenário F8 reprovado: '+id);}}
 const advClose=async()=>{await closeAll();await click('home-tab');};
 try{
  await advClose();await memory('phase8_before');
  for(const [file,method] of GROUPS)await require('./'+file)[method]({run,check,expect:(code,wanted,attempts=160)=>expect(code,wanted,attempts*50),click,present,dialog,tempProfile:profile,advClose});
  await memory('phase8_after_ui');
  // Calls use the existing authorized main-frame IPC; only fixed synthetic tasks.
  for(const p of inferencePlan()){
   const start=performance.now(),r=await run('window.marcialReader.'+p.method+'('+JSON.stringify(p.job)+')');
   phase.inferences.push(verifyResponse(p,r,round(performance.now()-start)));progress('fase8 inferência '+p.id+' OK');
  }
  await run('window.marcialReader.aiGenCancel()');
  await memory('phase8_after_inference');
  await advClose();await sleep(quick?1000:5000);await memory('phase8_closed');
  phase.outputs=outputSnapshot(profile);phase.outputsVerified=true;phase.originalsUnchanged=unchanged(fixtures,phase.fixtures);
  phase.timing=timing(phase.inferences);phase.complete=stepsComplete(phase.steps)&&inferenceComplete(phase.inferences)&&phase.originalsUnchanged&&phase.outputs.length===3;
  assert.equal(phase.complete,true,'Coleta F8 incompleta.');
 }finally{dialog.showOpenDialog=oldOpen;dialog.showSaveDialog=oldSave;phase.originalsUnchanged=unchanged(fixtures,phase.fixtures);await run('window.marcialReader.aiGenCancel()').catch(()=>{});}
}
function collectionComplete(r){
 const b=r?.benchmark,p=b?.phase8;
 if(r?.version!=='F8-06'||b?.version!=='F8-06'||!Array.isArray(b.checks)||b.checks.length!==20||new Set(b.checks.map(x=>x.id)).size!==20||!CHECKS.every(id=>b.checks.some(x=>x.id===id&&x.pass===true)))return false;
 const base={...r,version:'F7-06',benchmark:{...b,version:'F7-06',checks:b.checks.filter(x=>!CHECKS.includes(x.id))}};
 return phase7Complete(base)&&p?.complete===true&&stepsComplete(p.steps)&&inferenceComplete(p.inferences)&&p.originalsUnchanged===true&&p.outputsVerified===true&&p.fixtures?.length===4&&p.outputs?.length===3&&FIXTURES.every(n=>p.fixtures.some(x=>x.name===n&&/^[a-f0-9]{64}$/.test(x.sha256)))&&OUTPUTS.every(n=>p.outputs.some(x=>x.name===n&&/^[a-f0-9]{64}$/.test(x.sha256)))&&JSON.stringify(p.timing)===JSON.stringify(timing(p.inferences))&&['phase8_before','phase8_after_ui','phase8_after_inference','phase8_closed'].every(stage=>b.memory?.some(m=>m.stage===stage&&m.samples?.length===3))&&r.aiInventory?.unchanged===true&&sameAiInventory(r.aiInventory.initial,r.aiInventory.final)&&r.aiInventory.initial.semantic.models?.length===2&&r.aiInventory.initial.semantic.wheels?.length===21&&r.aiInventory.initial.generative.licenses?.length===2;
}
module.exports={FIXTURES,OUTPUTS,GROUPS,CHECKS,fixtureSnapshot,unchanged,stepsComplete,outputSnapshot,inferencePlan,verifyResponse,inferenceComplete,timing,runPhase8Quality,collectionComplete};
