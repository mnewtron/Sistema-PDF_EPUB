'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const PINS=Object.freeze({pypdf:'6.21.4',cryptography:'50.0.0',cffi:'2.1.1',pycparser:'3.0'});
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const validName=n=>typeof n==='string'&&n.length<1024&&n.split('/').every(x=>x&&x!=='.'&&x!=='..'&&!/[\\:\x00-\x1f]/.test(x));
const validHash=h=>typeof h==='string'&&/^[0-9a-f]{64}$/.test(h);
function inventory(root){
 const result={status:'REVIEW_REQUIRED',expectedFiles:0,matchingFiles:0,inventorySha256:null,contentSha256:null,versions:null,licenses:[],wheels:[],error:null};
 try{
  if(typeof root!=='string'||!path.isAbsolute(root))throw Error('Raiz ausente.');
  for(let p=root;;p=path.dirname(p)){const s=fs.lstatSync(p);if(s.isSymbolicLink()||!s.isDirectory())throw Error('Raiz redirecionada.');if(p===path.dirname(p))break;}
  const file=path.join(root,'inventory.json'),st=fs.lstatSync(file);if(!st.isFile()||st.size>16*1024*1024)throw Error('Manifesto inválido.');
  const raw=fs.readFileSync(file),m=JSON.parse(raw);result.inventorySha256=digest(raw);
  if(!m.versions||Object.keys(m.versions).length!==4||Object.entries(PINS).some(([n,v])=>m.versions[n]!==v))throw Error('Versões divergentes.');
  if(!m.files||Array.isArray(m.files)||typeof m.files!=='object'||!Object.hasOwn(m.files,'Scripts/python.exe'))throw Error('Inventário incompleto.');
  const entries=Object.entries(m.files);result.expectedFiles=entries.length;
  if(!entries.length||entries.length>30000||entries.some(([n,h])=>!validName(n)||!validHash(h)||n==='inventory.json'))throw Error('Inventário inválido.');
  const actual=new Map();
  function visit(dir,rel=''){
   for(const e of fs.readdirSync(dir,{withFileTypes:true})){
    const p=path.join(dir,e.name),n=rel?rel+'/'+e.name:e.name,s=fs.lstatSync(p);
    if(s.isSymbolicLink())throw Error('Link no runtime.');
    if(s.isDirectory()){visit(p,n);continue;}
    if(!s.isFile())throw Error('Arquivo irregular.');
    if(n==='inventory.json')continue;
    if(!Object.hasOwn(m.files,n)||s.size>128*1024*1024)throw Error('Arquivo inesperado ou acima do limite.');
    const sha=digest(fs.readFileSync(p));if(sha!==m.files[n])throw Error('Hash divergente.');
    actual.set(n,sha);result.matchingFiles++;
   }
  }
  visit(root);if(actual.size!==entries.length)throw Error('Arquivo ausente.');
  if(!Array.isArray(m.licenses)||new Set(m.licenses).size!==m.licenses.length||m.licenses.some(n=>!validName(n)||!actual.has(n)||!n.startsWith('Lib/site-packages/')||!path.basename(n).toLowerCase().includes('license'))||Object.keys(PINS).some(n=>!m.licenses.some(l=>l.toLowerCase().includes(n))))throw Error('Licenças ausentes ou divergentes.');
  if(!m.wheels||Object.keys(m.wheels).length!==4||Object.entries(m.wheels).some(([n,h])=>!validName(n)||n.includes('/')||!n.endsWith('.whl')||!validHash(h)||actual.get('wheelhouse/'+n)!==h)||Object.entries(PINS).some(([n,v])=>!Object.keys(m.wheels).some(f=>f.startsWith(n+'-'+v+'-'))))throw Error('Wheels divergentes.');
  result.versions={...PINS};result.licenses=m.licenses.slice().sort().map(n=>({name:n,sha256:actual.get(n)}));result.wheels=Object.keys(m.wheels).sort().map(n=>({name:n,sha256:m.wheels[n]}));
  result.contentSha256=digest(Buffer.from([...actual].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([n,h])=>n+'\0'+h+'\n').join('')));
  result.status='MATCH';
 }catch(e){result.error=e.code??(e instanceof SyntaxError?'JSON_INVALIDO':e.message);}
 return result;
}
function collectSecurityInventory(){return inventory(process.platform==='win32'&&process.env.LOCALAPPDATA?path.join(process.env.LOCALAPPDATA,'MarcialReader-Security','F7-01B'):null);}
function sameSecurityInventory(a,b){return a?.status==='MATCH'&&b?.status==='MATCH'&&JSON.stringify(a)===JSON.stringify(b);}
module.exports={PINS,inventory,collectSecurityInventory,sameSecurityInventory};
