'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {spawn}=require('node:child_process');
const {authorized}=require('./preferences-ipc.cjs');
const {validateDestination}=require('./ocr-batch.cjs');
const {writeNew}=require('./notebook.cjs');
const {windowsEngine}=require('./pdf-protection.cjs');
const hashes=require('./security-lab/validation-inventory.json');
const samples=['visual','self','tampered','expired','issued','revoked'];
const exact=(o,k)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(n=>Object.hasOwn(o,n));
const reportKeys=['sample','reference','sourceSha256','integrity','coverage','certificate','issuer','fingerprint','validFrom','validUntil','validity','trust','revocation','timestamp','pades','icp','overall'];
function validateJob(j){if(!exact(j,['sample','save'])||!samples.includes(j.sample)||typeof j.save!=='boolean')throw Error('Selecione uma amostra de validação.');return j;}
function verifyCorpus(root){
 for(const [name,sha] of Object.entries(hashes)){
  const file=path.join(root,'resources','fixtures','security','validation',name),s=fs.lstatSync(file);
  if(!s.isFile()||s.size>65536||crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')!==sha)throw Error('Corpus de validação alterado.');
 }
}
function validateReport(r,sample){
 if(!exact(r,reportKeys)||reportKeys.some(k=>typeof r[k]!=='string'||r[k].length>200)||r.sample!==sample||r.sourceSha256!==hashes[sample+'.pdf']||r.reference!=='2026-11-29T15:00:00+00:00')throw Error('Relatório inválido.');
 const values={integrity:['absent','valid','invalid'],coverage:['none','full'],validity:['not-applicable','expired','not-yet-valid','within-reference'],trust:['not-applicable','unknown-issuer','lab-root-only'],revocation:['not-applicable','unknown-offline','not-listed-lab','revoked-lab'],timestamp:['absent'],pades:['not-applicable','not-demonstrated'],icp:['not-applicable','not-icp-brasil'],overall:['no-signature','invalid-integrity','expired-reference','revoked-reference','inconclusive']};
 for(const [k,v] of Object.entries(values))if(!v.includes(r[k]))throw Error('Relatório inválido.');
 if(sample==='visual'){if(r.integrity!=='absent'||r.overall!=='no-signature'||r.fingerprint!=='none')throw Error('Relatório inválido.');}
 else if(!/^[a-f0-9]{64}$/.test(r.fingerprint)||!r.certificate.startsWith('CN=MarcialReader LAB ')||!r.issuer.startsWith('CN=MarcialReader LAB ')||r.coverage!=='full'||r.pades!=='not-demonstrated'||r.icp!=='not-icp-brasil')throw Error('Relatório inválido.');
 return r;
}
function execute(exe,sample,signal){
 return new Promise((resolve,reject)=>{
  if(signal.aborted)return reject(Error('Cancelado.'));
  const script=path.join(__dirname,'security-lab','verify_signature.py');
  const env=process.platform==='win32'?{SystemRoot:process.env.SystemRoot||'C:\\Windows',WINDIR:process.env.WINDIR||'C:\\Windows',PATH:path.join(process.env.SystemRoot||'C:\\Windows','System32')}: {PATH:'/usr/bin:/bin',LANG:'C.UTF-8'};
  const child=spawn(exe,['-I','-B',script],{shell:false,windowsHide:true,stdio:['pipe','pipe','ignore'],env,cwd:path.dirname(script)});
  let chunks=[],size=0,done=false;
  const abort=()=>finish(false),timer=setTimeout(abort,30000);
  function finish(ok,data){if(done)return;done=true;clearTimeout(timer);signal.removeEventListener('abort',abort);if(!ok)child.kill();chunks=[];ok?resolve(data):reject(Error('Verificação inconclusiva.'));}
  signal.addEventListener('abort',abort,{once:true});child.on('error',abort);child.stdin.on('error',abort);
  child.stdout.on('data',b=>{size+=b.length;if(size>8192)abort();else if(!done)chunks.push(b);});
  child.on('close',code=>{if(done)return;try{if(code!==0)throw Error();finish(true,validateReport(JSON.parse(Buffer.concat(chunks).toString('utf8')),sample));}catch{abort();}});
  child.stdin.end(JSON.stringify({sample}));
 });
}
function createSignatureValidationService({getWindow,dialog,engine=windowsEngine,run=execute,documents=()=>undefined,projectRoot=path.resolve(__dirname,'../..')}){
 let active=null,generation=0;
 const fail=error=>({ok:false,error}),ok=value=>({ok:true,value});
 function reset(){generation++;active?.abort();}
 async function validate(e,...a){
  if(!authorized(e,getWindow())||a.length!==1||active)return fail('Solicitação inválida ou operação em andamento.');
  let job;try{job=validateJob(a[0]);}catch(e){return fail(e.message);}
  const ctrl=new AbortController();active=ctrl;const token=generation;
  const live=()=>token===generation&&!ctrl.signal.aborted&&authorized(e,getWindow());
  try{
   verifyCorpus(projectRoot);
   let exe;try{exe=engine();}catch{return fail('Runtime de segurança F7-01B indisponível ou divergente.');}
   const report=validateReport(await run(exe,job.sample,ctrl.signal),job.sample);
   if(!live())return fail('Operação cancelada.');
   verifyCorpus(projectRoot);
   if(!job.save)return ok({report,canceled:false});
   const d=await dialog.showSaveDialog(getWindow(),{title:'Salvar relatório de validação fictícia',defaultPath:path.join(documents()||'.','MarcialReader_validacao_'+job.sample+'_LAB.json'),filters:[{name:'JSON',extensions:['json']}]});
   if(d.canceled)return ok({report,canceled:true});
   if(!live())return fail('Operação cancelada.');
   validateDestination(d.filePath,'.json',projectRoot);verifyCorpus(projectRoot);
   await writeNew(d.filePath,Buffer.from(JSON.stringify({scope:'laboratorio-sintetico-sem-validade-juridica',...report},null,2)+'\n','utf8'),'json');
   return ok({report,canceled:false,name:path.basename(d.filePath)});
  }catch(e){return fail(e.message==='Corpus de validação alterado.'?e.message:'Verificação ou salvamento inconclusivo. Confira o runtime, corpus e destino exclusivo fora do projeto.');}
  finally{active=null;}
 }
 return {validate,reset};
}
module.exports={validateJob,validateReport,verifyCorpus,execute,createSignatureValidationService};
