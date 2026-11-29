'use strict';
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const hash=b=>createHash('sha256').update(b).digest('hex');
// Only relative entries from the approved runtime archives. Refuse symlinks/junctions.
function verifyRuntime(base,manifest){
 const rows=manifest.files,expected=new Map();
 for(const e of rows){
  if(!e||typeof e.name!=='string'||!['python','packages'].includes(e.name.split('/')[0])||e.name.split('/').some(n=>!n||n==='.'||n==='..'||/[\\:]/.test(n))||!Number.isSafeInteger(e.bytes)||e.bytes<0||!(/^[0-9a-f]{64}$/).test(e.sha256)||expected.has(e.name))throw Error('Manifesto do runtime inválido.');
  expected.set(e.name,e);
 }
 const missing=[],changed=[],unexpected=[],unsafe=[],notices=[];let matching=0,totalBytes=0;
 function visit(dir,relative){
  for(const child of fs.readdirSync(dir,{withFileTypes:true})){
   const rel=relative?relative+'/'+child.name:child.name,p=path.join(dir,child.name),st=fs.lstatSync(p);
   if(st.isSymbolicLink()||(!st.isDirectory()&&!st.isFile())){unsafe.push(rel);continue;}
   if(st.isDirectory()){visit(p,rel);continue;}
   const e=expected.get(rel);
   if(!e){unexpected.push(rel);continue;}
   expected.delete(rel);totalBytes+=st.size;
   // Size check before reading; never read a larger substituted file.
   if(st.size!==e.bytes){changed.push(rel);continue;}
   const sha256=hash(fs.readFileSync(p));
   if(sha256!==e.sha256){changed.push(rel);continue;}
   matching++;if(e.notice)notices.push({name:rel,bytes:st.size,sha256});
  }
 }
 let error=null;
 try{
  if(!fs.lstatSync(base).isDirectory()||fs.lstatSync(base).isSymbolicLink())throw Error('Runtime ausente ou redirecionado.');
  // Reject redirected ancestors before walking any files.
  for(let p=path.dirname(base);;p=path.dirname(p)){if(fs.lstatSync(p).isSymbolicLink())throw Error('Raiz redirecionada.');if(p===path.dirname(p))break;}
  visit(base,'');
 }catch(e){error=e.code??'LEITURA_INTERROMPIDA';}
 missing.push(...expected.keys());
 const status=!error&&!missing.length&&!changed.length&&!unexpected.length&&!unsafe.length?'MATCH':'REVIEW_REQUIRED';
 return {status,expectedFiles:rows.length,matchingFiles:matching,bytesMatchedOrChecked:totalBytes,missing,changed,unexpected,unsafe,error,notices,expectedNotices:rows.filter(e=>e.notice).length,sourceArchives:manifest.sourceArchives??[]};
}
function electronNotices(root){
 return ['LICENSE','LICENSES.chromium.html'].map(name=>{
  const p=path.join(root,'node_modules/electron/dist',name);
  try{const stat=fs.lstatSync(p);if(!stat.isFile())throw Error();return {name,present:true,bytes:stat.size,sha256:hash(fs.readFileSync(p))};}
  catch{return {name,present:false};}
 });
}
function runtimeInventory(root){
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'resources/quality/runtime-f501-manifest.json'),'utf8'));
 return {privateRuntime:verifyRuntime(path.join(root,'saida/editor-f501'),manifest),electronNotices:electronNotices(root),scope:'Arquivos dos ZIP/wheel aprovados na F5-01; inventário de hashes e avisos, não auditoria CVE nem parecer de licenciamento. Runtime não executado nesta inspeção.'};
}
module.exports={verifyRuntime,runtimeInventory};
