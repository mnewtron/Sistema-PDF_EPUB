'use strict';
const fs=require('node:fs/promises'),{basename,dirname,extname}=require('node:path'),{randomUUID,createHash}=require('node:crypto');
const {validateArchive,limits}=require('./epub-archive.cjs');
const {authorized}=require('./preferences-ipc.cjs');
const MIB=1024*1024,MAX_FILE=100*MIB,MAX_TOTAL=150*MIB;
async function readFile(path,limit,max){
 const h=await fs.open(path,'r');
 try{
  const s=await h.stat();
  if(!s.isFile()||s.size<8||s.size>max||s.size>limit)throw Error('Limite de tamanho ou arquivo inválido.');
  const b=Buffer.alloc(s.size);let pos=0;
  while(pos<b.length){const {bytesRead}=await h.read(b,pos,b.length-pos,pos);if(!bytesRead)throw Error('Arquivo mudou durante a leitura.');pos+=bytesRead;}
  const after=await h.stat();
  if(after.size!==s.size||after.mtimeMs!==s.mtimeMs)throw Error('Arquivo mudou durante a leitura.');
  return b;
 }finally{await h.close();}
}
async function readPdf(path,limit){
 const b=await readFile(path,limit,MAX_FILE);
 if(!b.subarray(0,1024).includes(Buffer.from('%PDF-')))throw Error('Cabeçalho PDF ausente.');
 return new Uint8Array(b.buffer,b.byteOffset,b.byteLength);
}
async function readEpub(path,limit){
 const b=await readFile(path,limit,limits.compressed);
 await validateArchive(b);
 return b;
}
function createPdfService(dialog,getWindow,preferences){
 const leases=new Map();let busy=false,generation=0;
 const fail=error=>({ok:false,error});
 async function open(e,args,mode){
   if(!authorized(e,getWindow())||args.length!==1||!Number.isInteger(args[0])||args[0]<1||args[0]>5)return fail('Solicitação inválida.');
   if(!['pdf','epub','all'].includes(mode))return fail('Formato inválido.');
   if(busy)return fail('Uma abertura já está em andamento.');
   busy=true;const epoch=generation;const files=[],errors=[];
   try{
    const result=await dialog.showOpenDialog(getWindow(),{properties:['openFile','multiSelections'],filters:mode==='all'?[{name:'PDF e EPUB',extensions:['pdf','epub']},{name:'PDF',extensions:['pdf']},{name:'EPUB',extensions:['epub']}]:[{name:mode.toUpperCase(),extensions:[mode]}],defaultPath:(mode==='epub'?preferences.getEpubDirectory():preferences.getPdfDirectory())||undefined});
    if(result.canceled)return {ok:true,value:{files,errors}};
    for(const path of [...new Set(result.filePaths)]){
     if(epoch!==generation)return fail('Abertura cancelada.');
     if(files.length>=args[0]||leases.size>=5){errors.push('Limite de cinco abas atingido.');break;}
     try{
      const format=extname(path).toLowerCase().slice(1);
      if(!['pdf','epub'].includes(format)||(mode!=='all'&&mode!==format))throw Error('Extensão inválida.');
      const used=[...leases.values()].reduce((a,b)=>a+b.size,0);
      const raw=format==='pdf'?await readPdf(path,MAX_TOTAL-used):await readEpub(path,MAX_TOTAL-used);
      const bytes=new Uint8Array(raw.buffer,raw.byteOffset,raw.byteLength);
      const fingerprint=format==='epub'?createHash('sha256').update(raw).digest('hex'):null;
      if(fingerprint&&[...leases.values()].some(x=>x.fingerprint===fingerprint)){errors.push(basename(path).slice(0,200)+': livro já aberto.');continue;}
      if(epoch!==generation)return fail('Abertura cancelada.');
      const id=randomUUID();leases.set(id,{size:bytes.length,format,fingerprint});files.push({id,name:basename(path),bytes,format});
      try{if(format==='epub')preferences.setEpubDirectory(dirname(path));else preferences.setPdfDirectory(dirname(path));if(mode==='all')preferences.setPdfDirectory(dirname(path));}catch{}
     }catch(err){errors.push(basename(path).slice(0,200)+': '+(err.message==='Cabeçalho PDF ausente.'?err.message:'Documento inválido, protegido ou limite de memória atingido.'));}
    }
    return {ok:true,value:{files,errors}};
   }catch{for(const f of files)leases.delete(f.id);return fail('Não foi possível abrir o seletor.');}finally{busy=false;}
  }
 return {
  reset(){generation++;leases.clear();},
  open:(e,...args)=>open(e,args,'pdf'),
  openDocuments:(e,...args)=>args.length===2?open(e,[args[0]],args[1]):fail('Solicitação inválida.'),
  loadEpubState(e,...args){
   const lease=leases.get(args[0]);if(!authorized(e,getWindow())||args.length!==1||lease?.format!=='epub')return fail('Origem ou documento inválido.');
   try{return {ok:true,value:preferences.getEpubState(lease.fingerprint)};}catch{return fail('Falha ao ler preferências EPUB.');}
  },
  saveEpubState(e,...args){
   const lease=leases.get(args[0]);if(!authorized(e,getWindow())||args.length!==2||lease?.format!=='epub')return fail('Origem ou documento inválido.');
   try{return {ok:true,value:preferences.setEpubState(lease.fingerprint,args[1])};}catch{return fail('Preferências EPUB inválidas.');}
  },
  release(e,...args){
   if(!authorized(e,getWindow())||args.length!==1||typeof args[0]!=='string'||!/^[0-9a-f-]{36}$/.test(args[0]))return fail('Solicitação inválida.');
   leases.delete(args[0]);return {ok:true,value:true};
  }
 };
}
module.exports={createPdfService,readEpub,readPdf,MAX_FILE,MAX_TOTAL};
