'use strict';
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const {spawn}=require('node:child_process');
const {authorized}=require('./preferences-ipc.cjs');
const {validateDestination}=require('./ocr-batch.cjs');
const {writeNew}=require('./notebook.cjs');
const {windowsEngine}=require('./pdf-protection.cjs');
const sources={normal:['acroform_demo.pdf','1453462bea989e4ae695b6356de5af7c208decf12a5ad759cb3606b8cc404595'],active:['ativo_demo.pdf','c4c67c3ed9bb728edf33ac09dd65724640d24970202c8bc12da1ac838fd48aa0'],xfa:['xfa_demo.pdf','68d1395a3a96f8d3cb1761d1f7ad9a4af6efad8ccfdefbe8ee6b2d5875239cd5']};
function verifyFixture(root,sample){const [name,sha]=sources[sample];const file=path.join(root,'resources','fixtures','forms',name),st=fs.lstatSync(file);if(!st.isFile()||st.size>131072||crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')!==sha)throw Error('Amostra de formulário alterada.');}
function total(quantity,price){if(!/^[1-9][0-9]{0,2}$/.test(quantity)||!/^(?:0|[1-9][0-9]{0,3})(?:[.,][0-9]{1,2})?$/.test(price))throw Error('Quantidade ou preço inválido.');const [a,b='']=price.replace(',','.').split('.'),c=(Number(a)*100+Number(b.padEnd(2,'0')))*Number(quantity);return (Math.floor(c/100))+'.'+String(c%100).padStart(2,'0');}

const exact=(o,k)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(n=>Object.hasOwn(o,n));
function validateJob(j){
 if(!exact(j,['sample','mode','name','quantity','price','checked','radio','choice','extra','extraText'])||!Object.hasOwn(sources,j.sample)||!['inspect','fill','print'].includes(j.mode)||typeof j.checked!=='boolean'||typeof j.extra!=='boolean'||!['A','B'].includes(j.radio)||!['Estudo','Consulta','Arquivo'].includes(j.choice)||['name','quantity','price','extraText'].some(k=>typeof j[k]!=='string'||j[k].length>60))throw Error('Dados inválidos.');
 if(j.mode!=='inspect'){if(j.sample!=='normal'||!j.name.trim()||!j.extra&&j.extraText||[j.name,j.extraText].some(v=>/[^\x20-\x7e\xa0-\xff]/.test(v)))throw Error('Preencha os campos válidos da amostra normal.');total(j.quantity,j.price);}
 return j;
}
function execute(exe,job,signal){
 return new Promise((resolve,reject)=>{
  if(signal.aborted)return reject(Error('Cancelado.'));
  const script=path.join(__dirname,'security-lab','forms.py');
  const env=process.platform==='win32'?{SystemRoot:process.env.SystemRoot||'C:\\Windows',WINDIR:process.env.WINDIR||'C:\\Windows',PATH:path.join(process.env.SystemRoot||'C:\\Windows','System32')}: {PATH:'/usr/bin:/bin',LANG:'C.UTF-8'};
  const child=spawn(exe,['-I','-B',script],{shell:false,windowsHide:true,stdio:['pipe','pipe','ignore'],env,cwd:path.dirname(script)});
  let chunks=[],size=0,done=false;
  const abort=()=>finish(false);
  const timer=setTimeout(abort,30000);
  function finish(ok,data){if(done)return;done=true;clearTimeout(timer);signal.removeEventListener('abort',abort);if(!ok)child.kill();chunks=[];ok?resolve(data):reject(Error('Falha na verificação da amostra.'));}
  signal.addEventListener('abort',abort,{once:true});child.on('error',abort);child.stdin.on('error',abort);
  child.stdout.on('data',b=>{size+=b.length;if(size>512*1024)abort();else if(!done)chunks.push(b);});
  child.on('close',code=>{if(done)return;try{
   if(code!==0)throw Error();const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
   if(job.mode==='inspect'){if(!exact(data,['diagnosis'])||data.diagnosis!==job.sample)throw Error();return finish(true,data);}
   if(!exact(data,['pdf','total'])||typeof data.pdf!=='string'||data.total!==total(job.quantity,job.price))throw Error();
   const bytes=Buffer.from(data.pdf,'base64');
   if(bytes.toString('base64')!==data.pdf||bytes.length>256*1024||!/^%PDF-1\.[3-7]/.test(bytes.subarray(0,8).toString()))throw Error();
   finish(true,{bytes,total:data.total});
  }catch{abort();}});
  child.stdin.end(JSON.stringify(job));
 });
}
function createFormService({getWindow,dialog,engine=windowsEngine,run=execute,documents=()=>undefined,projectRoot=path.resolve(__dirname,'../..')}){
 let active=null,generation=0;
 const fail=error=>({ok:false,error}),ok=value=>({ok:true,value});
 function reset(){generation++;active?.abort();}
 async function form(e,...a){
  if(!authorized(e,getWindow())||a.length!==1||active)return fail('Solicitação inválida ou operação em andamento.');
  let job;try{job=validateJob(a[0]);}catch(e){return fail(e.message);}
  const ctrl=new AbortController();active=ctrl;const token=generation;
  const live=()=>token===generation&&!ctrl.signal.aborted&&authorized(e,getWindow());
  try{
   verifyFixture(projectRoot,job.sample);
   let exe;try{exe=engine();}catch{return fail('Runtime de segurança F7-01B indisponível ou divergente.');}
   if(job.mode==='inspect'){const result=await run(exe,job,ctrl.signal);if(!live()||result.diagnosis!==job.sample)return fail('Diagnóstico inconclusivo.');verifyFixture(projectRoot,job.sample);return ok({diagnosis:result.diagnosis,canceled:false});}
   const d=await dialog.showSaveDialog(getWindow(),{title:'Salvar formulário de demonstração',defaultPath:path.join(documents()||'.','MarcialReader_formulario_'+job.mode+'_LAB.pdf'),filters:[{name:'PDF',extensions:['pdf']}]});
   if(d.canceled)return ok({canceled:true});
   if(!live())return fail('Operação cancelada.');
   validateDestination(d.filePath,'.pdf',projectRoot);
   const result=await run(exe,job,ctrl.signal);
   if(!live())return fail('Operação cancelada.');
   verifyFixture(projectRoot,job.sample);
   if(!Buffer.isBuffer(result?.bytes)||result.bytes.length>256*1024||!/^%PDF-1\.[3-7]/.test(result.bytes.subarray(0,8).toString()))return fail('Saída inválida.');
   validateDestination(d.filePath,'.pdf',projectRoot);
   await writeNew(d.filePath,result.bytes,'pdf');
   return ok({canceled:false,name:path.basename(d.filePath),total:result.total});
  }catch(e){return fail(e.message==='Amostra de formulário alterada.'?e.message:'Não foi possível gerar ou salvar a cópia. Confira o runtime e um destino exclusivo fora do projeto.');}
  finally{active=null;}
 }
 return {form,reset};
}
module.exports={validateJob,total,verifyFixture,execute,createFormService};
