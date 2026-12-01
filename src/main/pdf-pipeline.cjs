'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{spawn}=require('node:child_process');
const {authorized}=require('./preferences-ipc.cjs'),{validateDestination}=require('./ocr-batch.cjs'),{writeNew}=require('./notebook.cjs'),{windowsEngine}=require('./pdf-protection.cjs');
const corpus=Object.freeze({
 estudo:['pipeline/estudo.pdf','cf0077f61590d04c266579909434be79a17deb6f280d68cc280ecb1775d50c9d','normal'],
 consulta:['pipeline/consulta.pdf','c6241e698b7f661d62c44596b56003b2c030fcde7f8c46071010c4cf887b7fce','normal'],
 active:['forms/ativo_demo.pdf','c4c67c3ed9bb728edf33ac09dd65724640d24970202c8bc12da1ac838fd48aa0','active'],
 xfa:['forms/xfa_demo.pdf','68d1395a3a96f8d3cb1761d1f7ad9a4af6efad8ccfdefbe8ee6b2d5875239cd5','xfa'],
 portfolio:['pipeline/portfolio.pdf','f2787c15cbd3c8d026c8384a932f568efb91647b764f9e3f15b8522d68dcd1e4','portfolio']
});
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
function validateJob(j){
 if(!exact(j,['samples','pipeline'])||!['rotate-compress','compress-text','rotate-compress-text'].includes(j.pipeline)||!Array.isArray(j.samples)||!j.samples.length||j.samples.length>5||j.samples.some(s=>typeof s!=='string'||!Object.hasOwn(corpus,s))||new Set(j.samples).size!==j.samples.length)throw Error('Seleção ou pipeline inválido.');
 return {samples:[...j.samples],pipeline:j.pipeline};
}
function verify(root,s){const [name,sha]=corpus[s],file=path.join(root,'resources','fixtures',name),st=fs.lstatSync(file);if(!st.isFile()||st.size>=131072||hash(fs.readFileSync(file))!==sha)throw Error('Amostra alterada.');return sha;}
function plan(j){j=validateJob(j);return j.samples.map(sample=>({sample,diagnosis:corpus[sample][2],status:'pending',outputs:[],expected:corpus[sample][2]==='normal'?['MR_'+sample+'.pdf',...(j.pipeline!=='rotate-compress'?['MR_'+sample+'.txt']:[])]:[]}));}
function decode(data,j){
 const diagnosis=corpus[j.sample][2];if(data?.diagnosis!==diagnosis)throw Error('Diagnóstico divergente.');
 if(diagnosis!=='normal'){if(!exact(data,['diagnosis']))throw Error('Saída inesperada.');return {diagnosis};}
 if(!exact(data,j.pipeline!=='rotate-compress'?['diagnosis','pdf','text']:['diagnosis','pdf'])||typeof data.pdf!=='string')throw Error('Saída inválida.');
 const pdf=Buffer.from(data.pdf,'base64');
 if(pdf.toString('base64')!==data.pdf||pdf.length>=131072||!/^%PDF-1\.[3-7]/.test(pdf.subarray(0,8).toString()))throw Error('PDF inválido.');
 if(j.pipeline!=='rotate-compress'&&(typeof data.text!=='string'||!data.text.length||Buffer.byteLength(data.text)>8192))throw Error('Texto inválido.');
 return {diagnosis,pdf,...(j.pipeline!=='rotate-compress'?{text:Buffer.from(data.text,'utf8')}:{})};
}
function execute(exe,j,signal){
 return new Promise((resolve,reject)=>{
  if(signal.aborted)return reject(Error('Cancelado.'));
  const script=path.join(__dirname,'security-lab','pipeline.py'),env=process.platform==='win32'?{SystemRoot:process.env.SystemRoot||'C:\\Windows',WINDIR:process.env.WINDIR||'C:\\Windows',PATH:path.join(process.env.SystemRoot||'C:\\Windows','System32')}:{PATH:'/usr/bin:/bin',LANG:'C.UTF-8'};
  const child=spawn(exe,['-I','-B',script],{shell:false,windowsHide:true,stdio:['pipe','pipe','ignore'],env,cwd:path.dirname(script)});
  let chunks=[],size=0,done=false;const abort=()=>finish(false),timer=setTimeout(abort,30000);
  function finish(ok,data){if(done)return;done=true;clearTimeout(timer);signal.removeEventListener('abort',abort);if(!ok)child.kill();chunks=[];ok?resolve(data):reject(Error('Processamento não concluído.'));}
  signal.addEventListener('abort',abort,{once:true});child.on('error',abort);child.stdin.on('error',abort);
  child.stdout.on('data',b=>{size+=b.length;if(size>256*1024)abort();else if(!done)chunks.push(b);});
  child.on('close',code=>{if(done)return;try{if(code!==0)throw Error();finish(true,decode(JSON.parse(Buffer.concat(chunks).toString('utf8')),j));}catch{abort();}});
  child.stdin.end(JSON.stringify(j));
 });
}
function createPipelineService({getWindow,dialog,engine=windowsEngine,run=execute,documents=()=>undefined,projectRoot=path.resolve(__dirname,'../..')}){
 let preview=null,state=null,active=null,generation=0;
 const ok=value=>({ok:true,value}),fail=error=>({ok:false,error});
 const auth=(e,a,n)=>authorized(e,getWindow())&&a.length===n;
 const snapshot=()=>state?JSON.parse(JSON.stringify(state)):null;
 const reportName='MR_pipeline_relatorio.json';
 function reset(){generation++;active?.abort();preview=null;state=null;}
 function inspect(e,...a){
  if(!auth(e,a,1)||active)return fail('Solicitação inválida ou operação em andamento.');
  preview=null;state=null;
  try{const job=validateJob(a[0]);for(const s of job.samples)verify(projectRoot,s);preview=job;return ok(plan(job));}catch{return fail('Seleção inválida ou amostra alterada.');}
 }
 async function start(e,...a){
  if(!auth(e,a,1)||a[0]!==true||active||!preview)return fail('Prévia e confirmação obrigatórias.');
  const job=preview,ctrl=new AbortController(),token=generation;active=ctrl;
  const live=()=>generation===token&&authorized(e,getWindow());
  try{
   const rows=plan(job);for(const s of job.samples)verify(projectRoot,s);
   const d=await dialog.showOpenDialog(getWindow(),{title:'Escolher pasta vazia ou sem arquivos conflitantes',defaultPath:documents(),properties:['openDirectory']});
   if(d.canceled||ctrl.signal.aborted||!live())return ok({canceled:true});
   if(d.filePaths?.length!==1)throw Error();
   const dir=d.filePaths[0],names=[reportName,...rows.flatMap(r=>r.expected)];
   for(const name of names)validateDestination(path.join(dir,name),path.extname(name),projectRoot);
   const exe=engine();preview=null;
   const current={pipeline:job.pipeline,status:'running',rows,report:null,originalsPreserved:null};state=current;
   // Await between items, so cancel requests can be handled, preserving completed outputs.
   for(const row of rows){
    if(ctrl.signal.aborted||!live())break;
    row.status='running';
    try{
     verify(projectRoot,row.sample);
     const result=await run(exe,{sample:row.sample,pipeline:job.pipeline},ctrl.signal);
     if(ctrl.signal.aborted||!live()){row.status='canceled';break;}
     verify(projectRoot,row.sample);
     if(result.diagnosis!==row.diagnosis)throw Error();
     if(row.diagnosis!=='normal'){row.status='blocked';continue;}
     for(const [i,name] of row.expected.entries()){
      if(ctrl.signal.aborted||!live())break;
      const b=i===0?result.pdf:result.text;
      if(!Buffer.isBuffer(b)||!b.length||b.length>=131072||(i===0&&!/^%PDF-1\.[3-7]/.test(b.subarray(0,8).toString())))throw Error();
      const dest=path.join(dir,name),ext=path.extname(name);validateDestination(dest,ext,projectRoot);
      await writeNew(dest,b,ext.slice(1));row.outputs.push({name,sha256:hash(b),bytes:b.length});
     }
     row.status=row.outputs.length===row.expected.length?'done':'canceled';
    }catch{row.status=ctrl.signal.aborted?'canceled':'error';}
   }
   if(!live())return fail('Operação encerrada.');
   for(const row of rows)if(row.status==='pending'||row.status==='running')row.status='canceled';
   current.status=ctrl.signal.aborted?'canceled':rows.some(r=>r.status==='error')?'error':'done';
   try{for(const s of job.samples)verify(projectRoot,s);current.originalsPreserved=true;}catch{current.originalsPreserved=false;current.status='error';}
   const report={version:1,pipeline:job.pipeline,status:current.status,originalsPreserved:current.originalsPreserved,rows:rows.map(r=>({...r,sourceSha256:corpus[r.sample][1]}))};
   try{const dest=path.join(dir,reportName);validateDestination(dest,'.json',projectRoot);await writeNew(dest,Buffer.from(JSON.stringify(report,null,2)+'\n'),'json');current.report=reportName;}catch{current.status='error';}
   return ok({canceled:current.status==='canceled',state:snapshot()});
  }catch{return fail('Não foi possível iniciar. Confira o runtime e uma pasta sem conflitos fora do projeto.');}
  finally{active=null;}
 }
 function status(e,...a){return auth(e,a,0)?ok(snapshot()):fail('Solicitação inválida.');}
 function cancel(e,...a){if(!auth(e,a,0)||!active)return fail('Nenhuma operação ativa.');active.abort();return ok(true);}
 return {inspect,start,status,cancel,reset};
}
module.exports={corpus,validateJob,verify,plan,decode,execute,createPipelineService};
