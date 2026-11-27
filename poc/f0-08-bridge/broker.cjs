'use strict';
const {spawn}=require('node:child_process');
const fs=require('node:fs/promises');
const syncfs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const crypto=require('node:crypto');
const OPS=new Set(['abrir_texto','abrir_imagem','substituir_texto','formatar','inserir','substituir','mover','excluir']);
const failure=error=>({ok:false,error});
function validRequest(req){
 if(!req||typeof req!=='object'||Array.isArray(req)||req.v!==1||!OPS.has(req.op))return false;
 const keys=Object.keys(req).sort().join(',');
 if(req.op==='substituir_texto')return keys==='op,text,v'&&typeof req.text==='string'&&req.text.trim().length>0&&[...req.text].length<=80&&!/[\p{Cc}\p{Cf}]/u.test(req.text);
 return keys==='op,v';
}
function decode64(s,max){
 if(typeof s!=='string'||s.length>Math.ceil(max/3)*4||!s.length||!(/^[A-Za-z0-9+/]+={0,2}$/).test(s))throw Error('Dados inválidos.');
 const b=Buffer.from(s,'base64');if(!b.length||b.length>max||b.toString('base64')!==s)throw Error('Dados inválidos.');
 return b;
}
function validateResponse(r,op){
 if(!r||r.v!==1||typeof r.ok!=='boolean')throw Error('Protocolo inválido.');
 if(!r.ok)return failure('Operação rejeitada pelo motor.');
 if(r.op!==op||r.edited!==!op.startsWith('abrir_')||r.page2Preserved!==true||!Array.isArray(r.pages)||r.pages.length!==2||!/^[a-f0-9]{64}$/.test(r.sha256))throw Error('Resposta inválida.');
 for(const p of r.pages){const b=decode64(p,1024*1024);if(b.length<33||!b.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))||b.readUInt32BE(8)!==13||b.toString('ascii',12,16)!=='IHDR'||b.readUInt32BE(16)<1||b.readUInt32BE(16)>800||b.readUInt32BE(20)<1||b.readUInt32BE(20)>900)throw Error('Prévia inválida.');}
 let pdf=null;
 if(r.edited){
  pdf=decode64(r.pdf,1024*1024);
  if(pdf.subarray(0,5).toString()!=='%PDF-'||crypto.createHash('sha256').update(pdf).digest('hex')!==r.sha256)throw Error('PDF inválido.');
 }else if(r.pdf!==null)throw Error('Resposta inesperada.');
 return {ok:true,edited:r.edited,pages:r.pages,sha256:r.sha256,pdf};
}
function createBroker({python,worker,engine,timeout=15000,spawnFn=spawn,tempRoot=os.tmpdir(),outputLimit=5*1024*1024}){
 let active=null;
 function cancel(reason='Operação cancelada.'){
  if(!active)return false;
  active.abort(reason);return true;
 }
 async function run(req){
  if(!validRequest(req))return failure('Solicitação inválida.');
  if(active)return failure('Outra operação em andamento.');
  return new Promise(resolve=>{
   let child,why=null,bytes=0,errors=0,chunks=[],timer,jobTemp;
   const job={abort(reason){if(!why){why=reason;try{child.kill('SIGKILL');}catch{}}}};
   active=job;
   const finish=value=>{clearTimeout(timer);if(jobTemp){try{syncfs.rmSync(jobTemp,{recursive:true,force:true});}catch{}jobTemp=null;}if(active===job)active=null;resolve(value);};
   try{
    jobTemp=syncfs.mkdtempSync(path.join(tempRoot,'mr05c-job-'));
    child=spawnFn(python,['-I',worker,engine],{cwd:engine,shell:false,windowsHide:true,stdio:['pipe','pipe','pipe'],env:{...process.env,TEMP:jobTemp,TMP:jobTemp,TMPDIR:jobTemp}});
    timer=setTimeout(()=>job.abort('Tempo limite excedido.'),timeout);
    child.stdout.on('data',data=>{bytes+=data.length;if(bytes>outputLimit)job.abort('Resposta acima do limite.');else if(!why)chunks.push(data);});
    child.stderr.on('data',data=>{errors+=data.length;if(errors>65536)job.abort('Diagnóstico acima do limite.');});
    child.stdin.on('error',()=>{});
    child.once('error',()=>finish(failure('Motor indisponível.')));
    child.once('close',code=>{
     if(why)return finish(failure(why));
     if(code!==0)return finish(failure('Motor terminou com falha.'));
     try{finish(validateResponse(JSON.parse(Buffer.concat(chunks).toString('utf8')),req.op));}
     catch{finish(failure('Resposta inválida do motor.'));}
    });
    child.stdin.end(JSON.stringify(req),'utf8');
   }catch{finish(failure('Motor indisponível.'));}
  });
 }
 return {run,cancel,busy:()=>!!active};
}
async function saveExclusive(file,bytes){
 if(!path.isAbsolute(file)||path.extname(file).toLowerCase()!=='.pdf'||!Buffer.isBuffer(bytes))throw Error('Destino inválido.');
 const handle=await fs.open(file,'wx');
 try{await handle.writeFile(bytes);await handle.sync();}finally{await handle.close();}
}
module.exports={createBroker,validRequest,validateResponse,saveExclusive};
