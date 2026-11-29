'use strict';
// Inventory of the separately installed OCR runtime, not a trust or CVE verdict.
// Never searches PATH, installs, executes, or copies the external runtime.
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const MAX_FILE=256*1024*1024,MAX_TOTAL=768*1024*1024,MAX_ENTRIES=1000;
function regular(p,dir=false){const s=fs.lstatSync(p);if(s.isSymbolicLink()||!(dir?s.isDirectory():s.isFile()))throw Error('Entrada OCR não regular.');return s;}
function inventory(folder){
 const files=[];let total=0;
 try{
  if(!path.isAbsolute(folder)||folder.startsWith('\\\\')||folder.startsWith('//'))throw Error('Raiz OCR não local.');
  for(let p=folder;;p=path.dirname(p)){regular(p,true);if(path.dirname(p)===p)break;}
  regular(path.join(folder,'tessdata'),true);regular(path.join(folder,'tessdata','configs'),true);
  const top=fs.readdirSync(folder,{withFileTypes:true}),data=fs.readdirSync(path.join(folder,'tessdata'),{withFileTypes:true});
  if(top.length+data.length>MAX_ENTRIES)throw Error('Inventário OCR excede limite.');
  const notice=n=>/^(license|licence|copying|notice|copyright|third.party)([._ -]|$)/i.test(n);
  const candidates=top.filter(e=>/\.(exe|dll)$/i.test(e.name)||notice(e.name)).map(e=>e.name)
   .concat(data.filter(e=>notice(e.name)).map(e=>'tessdata/'+e.name),['tessdata/por.traineddata','tessdata/eng.traineddata','tessdata/configs/tsv']);
  const names=[...new Set(candidates)].sort();
  if(!names.some(n=>n.toLowerCase()==='tesseract.exe'))throw Error('Executável OCR ausente.');
  for(const n of names){
   if(n.includes('\\')||n.split('/').some(x=>!x||x==='..'||x==='.'||x.includes(':')))throw Error('Nome OCR inválido.');
   const p=path.join(folder,n),st=regular(p);
   if(st.size<1||st.size>MAX_FILE||(total+=st.size)>MAX_TOTAL)throw Error('Inventário OCR excede limite de bytes.');
   const fd=fs.openSync(p,'r');let sha;
   try{const before=fs.fstatSync(fd);if(!before.isFile()||before.dev!==st.dev||before.ino!==st.ino||before.size!==st.size||before.mtimeMs!==st.mtimeMs)throw Error('Arquivo OCR alterado.');
    const h=createHash('sha256'),buf=Buffer.allocUnsafe(128*1024);let read=0;while(read<st.size){const n=fs.readSync(fd,buf,0,Math.min(buf.length,st.size-read),read);if(!n)throw Error('Leitura OCR incompleta.');h.update(buf.subarray(0,n));read+=n;}
    const after=fs.fstatSync(fd);if(after.size!==before.size||after.mtimeMs!==before.mtimeMs)throw Error('Arquivo OCR alterado.');sha=h.digest('hex');
   }finally{fs.closeSync(fd);}
   files.push({name:n,bytes:st.size,sha256:sha,notice:notice(path.basename(n))});
  }
  return {status:'RECORDED',files,noticeCount:files.filter(f=>f.notice).length,scope:'Executáveis/DLLs de topo, modelos por/eng, config TSV e avisos de topo/tessdata; não é inventário integral, aprovação de procedência, sandbox ou auditoria CVE.'};
 }catch(e){return {status:'REVIEW_REQUIRED',files,noticeCount:files.filter(f=>f.notice).length,error:String(e.code??e.message).slice(0,120)};}
}
function collectOcrInventory(){
 if(process.platform!=='win32'||process.arch!=='x64')return {status:'NOT_WINDOWS_X64',files:[],noticeCount:0};
 try{return inventory(require('./ocr-lab.cjs').windowsEngine().cwd);}
 catch(e){return {status:'REVIEW_REQUIRED',files:[],noticeCount:0,error:String(e.message).slice(0,120)};}
}
function sameInventory(a,b){return a?.status==='RECORDED'&&b?.status==='RECORDED'&&JSON.stringify(a.files)===JSON.stringify(b.files);}
module.exports={inventory,collectOcrInventory,sameInventory};
