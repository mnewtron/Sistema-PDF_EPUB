'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const SEM=require('./ai-lab/model.json'),WHEELS=require('./ai-lab/wheels-f802.json'),GEN=require('./ai-gen-lab/model.json');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const sha=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const validName=n=>typeof n==='string'&&n.length<=1024&&n.split('/').every(x=>x&&x!=='.'&&x!=='..'&&!/[\\:\x00-\x1f]/.test(x));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function regular(p,dir=false){const s=fs.lstatSync(p);if(s.isSymbolicLink()||!(dir?s.isDirectory():s.isFile()))throw Error('Arquivo ou diretório irregular.');return s;}
function fileRecord(p,max=512*1024*1024){
 const s=regular(p);if(s.size<0||s.size>max)throw Error('Arquivo acima do limite.');
 const fd=fs.openSync(p,'r'),buffer=Buffer.alloc(1024*1024),h=crypto.createHash('sha256');let total=0;
 try{let n;while((n=fs.readSync(fd,buffer,0,buffer.length,null))>0){total+=n;if(total>s.size)throw Error('Arquivo alterado.');h.update(buffer.subarray(0,n));}const after=fs.fstatSync(fd);if(total!==s.size||after.size!==s.size||after.mtimeMs!==s.mtimeMs)throw Error('Arquivo alterado.');}
 finally{fs.closeSync(fd);}
 return {bytes:total,sha256:h.digest('hex')};
}
function snapshot(root,maxFile){
 if(typeof root!=='string'||!path.isAbsolute(root))throw Error('Runtime indisponível.');
 for(let p=root;;p=path.dirname(p)){regular(p,true);if(p===path.dirname(p))break;}
 const result=Object.create(null),pending=[[root,'']];let count=0;
 while(pending.length){const [dir,rel]=pending.pop();for(const e of fs.readdirSync(dir,{withFileTypes:true})){
  const n=rel?rel+'/'+e.name:e.name,p=path.join(dir,e.name),s=fs.lstatSync(p);
  if(!validName(n)||s.isSymbolicLink()||++count>30000)throw Error('Caminho ou inventário inválido.');
  if(s.isDirectory()){pending.push([p,n]);continue;}
  if(n==='inventory.json')continue;
  result[n]=fileRecord(p,maxFile);
 }}
 return Object.fromEntries(Object.entries(result).sort(([a],[b])=>a<b?-1:a>b?1:0));
}
function manifest(root){const p=path.join(root,'inventory.json');if(regular(p).size>16*1024*1024)throw Error('Manifesto acima do limite.');const raw=fs.readFileSync(p);return {data:JSON.parse(raw),sha256:hash(raw)};}
function matchRecord(a,b){return !!a&&!!b&&Number.isSafeInteger(b.bytes)&&b.bytes>=0&&sha(b.sha256)&&a.bytes===b.bytes&&a.sha256===b.sha256;}
function recordsMatch(a,b){return !!b&&!Array.isArray(b)&&typeof b==='object'&&Object.keys(a).length===Object.keys(b).length&&Object.entries(a).every(([n,r])=>Object.hasOwn(b,n)&&matchRecord(r,b[n]));}
function semanticInventory(root,config=SEM,wheels=WHEELS){
 try{
  const actual=snapshot(root,256*1024*1024),m=manifest(root),v=m.data;
  if(v.stage!=='F8-02'||v.revision!==config.revision||v.verified!==true||!same(v.versions,config.versions)||!recordsMatch(actual,v.files)||!actual['venv/Scripts/python.exe'])throw Error('Manifesto ou conteúdo semântico divergente.');
  const models=Object.keys(config.files).sort().map(n=>{const a=actual['model/'+n];if(!a||a.sha256!==config.files[n].sha256)throw Error('Modelo semântico divergente.');return {name:n,...a};});
  const wheelRows=wheels.map(w=>{const a=actual['wheelhouse/'+w.filename];if(!matchRecord(a,w))throw Error('Wheel divergente.');return {name:w.filename,...a};});
  if(Object.keys(actual).filter(n=>n.startsWith('wheelhouse/')).length!==wheels.length)throw Error('Wheel inesperado.');
  const licenses=Object.keys(actual).filter(n=>/license|notice|copying/i.test(n.split('/').at(-1))).sort();
  if(!Array.isArray(v.licenses)||!same([...v.licenses].sort(),licenses)||['onnxruntime','numpy'].some(n=>!licenses.some(l=>l.toLowerCase().includes(n))))throw Error('Avisos semânticos divergentes.');
  return {status:'MATCH',files:Object.keys(actual).length,inventorySha256:m.sha256,contentSha256:hash(JSON.stringify(actual)),revision:config.revision,versions:config.versions,models,wheels:wheelRows,licenses:licenses.map(n=>({name:n,...actual[n]})),licenseDeclared:config.licenseDeclaredByOriginal};
 }catch{return {status:'REVIEW_REQUIRED',error:'Inventário semântico ausente ou divergente.'};}
}
function generativeInventory(root,config=GEN,licenseDir=path.join(__dirname,'ai-gen-lab')){
 try{
  const actual=snapshot(root,512*1024*1024),m=manifest(root);
  if(!same(m.data,config))throw Error('Manifesto generativo divergente.');
  const files=Object.fromEntries(Object.entries(config.files).map(([n,r])=>['bin/'+n,r]));files[config.modelFile.name]=config.modelFile;
  const licenses=['LICENSE-Qwen.txt','LICENSE-llama.cpp.txt'].map(n=>{
   const a=actual[n];const p=path.join(root,n),ref=path.join(licenseDir,n);if(!a||a.bytes>1024*1024||regular(ref).size>1024*1024)throw Error('Licença inválida.');
   const normalized=p=>fs.readFileSync(p,'utf8').replace(/\r\n/g,'\n');
   if(normalized(p)!==normalized(ref))throw Error('Licença divergente.');files[n]=a;return {name:n,...a};
  });
  if(!recordsMatch(actual,files))throw Error('Arquivos generativos divergentes.');
  return {status:'MATCH',files:Object.keys(actual).length,inventorySha256:m.sha256,contentSha256:hash(JSON.stringify(actual)),revision:config.revision,runtime:config.runtime,model:{name:config.modelFile.name,...actual[config.modelFile.name]},binaries:Object.keys(config.files).sort().map(n=>({name:n,...actual['bin/'+n]})),licenses};
 }catch{return {status:'REVIEW_REQUIRED',error:'Inventário generativo ausente ou divergente.'};}
}
function collectAiInventory(){const root=process.platform==='win32'&&process.env.LOCALAPPDATA?path.join(process.env.LOCALAPPDATA,'MarcialReader-AI'):null;return {semantic:semanticInventory(root&&path.join(root,'F8-02')),generative:generativeInventory(root&&path.join(root,'F8-03A'))};}
function sameAiInventory(a,b){return ['semantic','generative'].every(k=>a?.[k]?.status==='MATCH'&&b?.[k]?.status==='MATCH'&&same(a[k],b[k]));}
module.exports={fileRecord,snapshot,recordsMatch,semanticInventory,generativeInventory,collectAiInventory,sameAiInventory};
