'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {round}=require('./quality-model.cjs'),{stamp}=require('./quality-phase6-report.cjs');
const FIXTURES=Object.freeze(['estudo_busca.pdf','security/senha_demo.pdf','security/sanitizacao_demo.pdf','security/assinatura_marcador_demo.pdf',...['expired.pdf','issued.pdf','lab.crl','revoked.pdf','root.cer','self.pdf','tampered.pdf','visual.pdf'].map(n=>'security/validation/'+n),...['acroform_demo.pdf','ativo_demo.pdf','xfa_demo.pdf'].map(n=>'forms/'+n),...['consulta.pdf','estudo.pdf','portfolio.pdf'].map(n=>'pipeline/'+n)]);
const OUTPUTS=Object.freeze(['f701b-encrypted.pdf','f702-clean.pdf','f702-redacted.pdf','f703a-visual.pdf','f703a-digital.pdf','f703b-report.json','f704-fill.pdf','f704-print.pdf']);
const EXPECTED=Object.freeze({f701a:4,f701b:4,f702:5,f703a:4,f703b:6,f704:4,f705:5});
function fixtureSnapshot(root){return FIXTURES.map(n=>stamp(root,n));}
function unchanged(root,before){try{return JSON.stringify(before)===JSON.stringify(fixtureSnapshot(root));}catch{return false;}}
function stepsComplete(steps){
 return Array.isArray(steps)&&steps.length===32&&new Set(steps.map(s=>s.id)).size===32&&steps.every(s=>s.pass===true&&Number.isFinite(s.ms)&&s.ms>=0)&&Object.entries(EXPECTED).every(([p,n])=>steps.filter(s=>s.id.startsWith(p+'_')).length===n);
}
function outputSnapshot(profile){
 const dirs=fs.readdirSync(profile,{withFileTypes:true}).filter(e=>e.name.startsWith('pipeline-')&&e.isDirectory()&&!e.isSymbolicLink());
 if(dirs.length!==2)throw Error('Dois lotes de evidência esperados.');
 const outputs=OUTPUTS.map(n=>stamp(profile,n)),presets=new Set(),pipelines=[];
 for(const d of dirs){
  const dir=path.join(profile,d.name),file='MR_pipeline_relatorio.json',repStamp=stamp(profile,d.name+'/'+file),report=JSON.parse(fs.readFileSync(path.join(dir,file),'utf8'));
  if(report.version!==1||report.status!=='done'||report.originalsPreserved!==true||!['rotate-compress','compress-text'].includes(report.pipeline)||presets.has(report.pipeline))throw Error('Relatório de lote inválido.');
  presets.add(report.pipeline);
  const corpus=require('./pdf-pipeline.cjs').corpus,rows=report.rows;
  if(!Array.isArray(rows)||rows.length!==5||new Set(rows.map(r=>r.sample)).size!==5)throw Error('Linhas de relatório inválidas.');
  const names=[file],artifacts=[repStamp];
  for(const row of rows){
   if(!Object.hasOwn(corpus,row.sample)||row.sourceSha256!==corpus[row.sample][1]||row.diagnosis!==corpus[row.sample][2])throw Error('Identificação da fonte divergente.');
   const normal=row.diagnosis==='normal',expected=normal?['MR_'+row.sample+'.pdf',...(report.pipeline==='compress-text'?['MR_'+row.sample+'.txt']:[])]:[];
   if(row.status!==(normal?'done':'blocked')||JSON.stringify(row.expected)!==JSON.stringify(expected)||!Array.isArray(row.outputs)||row.outputs.length!==expected.length)throw Error('Estado do lote divergente.');
   for(let i=0;i<expected.length;i++){const o=row.outputs[i],n=expected[i],entry=stamp(profile,d.name+'/'+n);if(o.name!==n||o.sha256!==entry.sha256||o.bytes!==entry.bytes)throw Error('Hash/bytes de saída de lote divergentes.');names.push(n);artifacts.push(entry);}
  }
  if(JSON.stringify(fs.readdirSync(dir).sort())!==JSON.stringify(names.sort()))throw Error('Arquivos inesperados no lote.');
  outputs.push(...artifacts);pipelines.push({preset:report.pipeline,completed:2,blocked:3,outputs:artifacts.length,hashesVerified:true});
 }
 return {outputs:outputs.sort((a,b)=>a.name.localeCompare(b.name)),pipelines:pipelines.sort((a,b)=>a.preset.localeCompare(b.preset))};
}
const GROUPS=[
 ['quality-password.cjs','runPasswordChecks'],['quality-protection.cjs','runProtectionChecks'],['quality-sanitization.cjs','runSanitizationChecks'],['quality-signature.cjs','runSignatureChecks'],['quality-signature-validation.cjs','runSignatureValidationChecks'],['quality-forms.cjs','runFormChecks'],['quality-pipeline.cjs','runPipelineChecks']];
async function runPhase7Quality({report,fixtures,profile,run,expect,click,present,dialog,closeAll,memory,progress,sleep,quick}){
 const phase=report.phase7,oldOpen=dialog.showOpenDialog,oldSave=dialog.showSaveDialog;
 async function check(id,fn){
  const t=performance.now();
  try{await fn();phase.steps.push({id,pass:true,ms:round(performance.now()-t)});progress('fase7 '+id+' OK');}
  catch{phase.steps.push({id,pass:false,ms:round(performance.now()-t),error:'Cenário de segurança não aprovado.'});throw Error('Cenário de segurança não aprovado: '+id);}
 }
 const advClose=async()=>{await closeAll();await click('home-tab');};
 try{
  await advClose();await memory('phase7_before');
  for(const [file,method] of GROUPS){await require('./'+file)[method]({run,check,expect:(code,wanted,attempts=160)=>expect(code,wanted,attempts*50),click,present,dialog,tempProfile:profile,advClose});}
  await memory('phase7_after');
  await advClose();await sleep(quick?1000:5000);await memory('phase7_closed');
  const o=outputSnapshot(profile);phase.outputs=o.outputs;phase.pipelines=o.pipelines;
  phase.originalsUnchanged=unchanged(fixtures,phase.fixtures);
  phase.complete=stepsComplete(phase.steps)&&phase.outputs.length===16&&phase.originalsUnchanged&&phase.pipelines.length===2;
  assert.equal(phase.complete,true,'Coleta F7 incompleta.');
 }finally{dialog.showOpenDialog=oldOpen;dialog.showSaveDialog=oldSave;phase.originalsUnchanged=unchanged(fixtures,phase.fixtures);}
}
function collectionComplete(r){
 const b=r?.benchmark,n=r?.quick===true?1:5,pdf=r?.quick===true?4:20;
 return !!(r?.errors?.length===0&&typeof r.quick==='boolean'&&r.version==='F7-06'&&r.buildUnchanged===true&&r.lockUnchanged===true&&r.securityInventory?.unchanged===true&&r.ocrInventory?.unchanged===true&&r.runtimeInventoryApproved===true&&r.runtimeInventoryFinal?.privateRuntime?.status==='MATCH'&&
  (r.quick||r.audit?.status==='COMPLETED')&&r.pdfaSample?.profile==='2b'&&r.startupTrials?.length===n&&r.startupTrials.every(t=>t.complete===true&&Number.isFinite(t.ms)&&t.ms>=0)&&
  b?.version==='F7-06'&&b.quick===r.quick&&b.complete===true&&b.checks?.length===16&&new Set(b.checks.map(c=>c.id)).size===16&&b.checks.every(c=>c.pass===true)&&b.openings?.filter(x=>x.kind==='pdf').length===pdf&&b.cycles?.length===n&&
  b.study?.complete===true&&b.study.steps?.length===6&&b.phase4?.complete===true&&b.phase4.steps?.length===6&&b.phase5?.complete===true&&b.phase5.steps?.length===13&&b.phase6?.complete===true&&b.phase6.steps?.length===35&&b.phase7?.complete===true&&stepsComplete(b.phase7.steps)&&b.phase7.fixtures?.length===18&&b.phase7.originalsUnchanged===true&&b.phase7.outputs?.length===16&&b.phase7.pipelines?.length===2&&b.phase7.pipelines.every(p=>p.hashesVerified===true)&&
  ['phase7_before','phase7_after','phase7_closed'].every(stage=>b.memory?.some(m=>m.stage===stage&&m.samples?.length===3)));
}
module.exports={collectionComplete,FIXTURES,OUTPUTS,EXPECTED,fixtureSnapshot,unchanged,stepsComplete,outputSnapshot,runPhase7Quality};
