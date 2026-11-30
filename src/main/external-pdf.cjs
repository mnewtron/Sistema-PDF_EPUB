'use strict';
const path=require('node:path');
const fs=require('node:fs/promises');
const p=path.win32;
function parseExternal(argv){
 if(!Array.isArray(argv)||argv.length!==3||argv[1]!=='--mr-open-pdf')return [];
 const f=argv[2];
 if(typeof f!=='string'||f.length>32767||! /^[A-Za-z]:[\\/]/.test(f)||/[\x00-\x1f]/.test(f)||f.slice(2).includes(':')||p.extname(f).toLowerCase()!=='.pdf'||f.split(/[\\/]/).some(s=>s==='..'||s==='.'||s.endsWith('.')||s.endsWith(' ')))return [];
 return [p.normalize(f)];
}
function queueExternal(){
 let items=[];return {
  add(argv){for(const file of parseExternal(argv)){if(items.length<5&&!items.some(x=>x.toLowerCase()===file.toLowerCase()))items.push(file);}},
  pending(){return items.length!==0;},
  take(n){return items.splice(0,n);},
  clear(){items=[];}
 };
}
async function regularExternal(file,io=fs){
 for(let f=file;;f=p.dirname(f)){
  const st=await io.lstat(f);
  if(st.isSymbolicLink()||(f===file?!st.isFile():!st.isDirectory()))throw Error('Arquivo externo irregular.');
  if(f===p.dirname(f))break;
 }
 return file;
}
module.exports={parseExternal,queueExternal,regularExternal};
