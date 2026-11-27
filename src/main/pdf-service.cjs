'use strict';
const fs=require('node:fs/promises'),{basename,dirname,extname,isAbsolute}=require('node:path'),{randomUUID,createHash}=require('node:crypto');
const {validateArchive,limits}=require('./epub-archive.cjs');
const {authorized}=require('./preferences-ipc.cjs');
const {writeNew}=require('./notebook.cjs');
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
 const leases=new Map();let busy=false,generation=0,saving=false;
 const fail=error=>({ok:false,error});
 async function open(e,args,mode,dropped){
   if(!authorized(e,getWindow())||args.length!==1||!Number.isInteger(args[0])||args[0]<1||args[0]>5)return fail('Solicitação inválida.');
   if(!['pdf','epub','all'].includes(mode))return fail('Formato inválido.');
   if(busy)return fail('Uma abertura já está em andamento.');
   busy=true;const epoch=generation;const files=[],errors=[];
   try{
    const result=dropped?{canceled:false,filePaths:dropped}:await dialog.showOpenDialog(getWindow(),{properties:['openFile','multiSelections'],filters:mode==='all'?[{name:'PDF e EPUB',extensions:['pdf','epub']},{name:'PDF',extensions:['pdf']},{name:'EPUB',extensions:['epub']}]:[{name:mode.toUpperCase(),extensions:[mode]}],defaultPath:(mode==='epub'?preferences.getEpubDirectory():preferences.getPdfDirectory())||undefined});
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
      const fingerprint=createHash('sha256').update(raw).digest('hex');
      if(format==='epub'&&[...leases.values()].some(x=>x.format==='epub'&&x.fingerprint===fingerprint)){errors.push(basename(path).slice(0,200)+': livro já aberto.');continue;}
      if(epoch!==generation)return fail('Abertura cancelada.');
      const id=randomUUID();leases.set(id,{size:bytes.length,format,fingerprint,title:basename(path).slice(0,300)});files.push({id,name:basename(path),bytes,format});
      try{if(format==='epub')preferences.setEpubDirectory(dirname(path));else preferences.setPdfDirectory(dirname(path));if(mode==='all')preferences.setPdfDirectory(dirname(path));}catch{}
     }catch(err){errors.push(basename(path).slice(0,200)+': '+(err.message==='Cabeçalho PDF ausente.'?err.message:'Documento inválido, protegido ou limite de memória atingido.'));}
    }
    return {ok:true,value:{files,errors}};
   }catch{for(const f of files)leases.delete(f.id);return fail('Não foi possível abrir o seletor.');}finally{busy=false;}
  }
 function study(e,args,length,operation){
  if(!authorized(e,getWindow())||args.length!==length||typeof args[0]!=='string')return fail('Solicitação de marcação inválida.');
  const lease=leases.get(args[0]);if(lease?.format!=='pdf')return fail('PDF não autorizado ou fechado.');
  try{
   const doc=preferences.registerDocument({fingerprint:lease.fingerprint,title:lease.title,format:'pdf'});
   return {ok:true,value:operation(doc.id)};
  }catch{return fail('Não foi possível acessar a marcação. Verifique o limite ou os dados da seleção.');}
 }
 return {
  listStudy(e,...args){return study(e,args,1,id=>preferences.listAnnotations(id));},
  addStudy(e,...args){return study(e,args,2,id=>{
   const data=args[1];const keys=['type','color','anchor','quote'];const allowed=[...keys,'note','tag'];
   if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).some(k=>!allowed.includes(k))||!keys.every(k=>Object.hasOwn(data,k)))throw Error('Marcação inválida.');
   if(preferences.listAnnotations(id).length>=500)throw Error('Limite de 500 marcações.');
   return preferences.addAnnotation({documentId:id,type:data.type,color:data.color,anchor:data.anchor,quote:data.quote,note:data.note??'',tag:data.tag??''});
  });},
  updateStudy(e,...args){return study(e,args,3,id=>preferences.updateAnnotation(id,args[1],args[2]));},
  removeStudy(e,...args){return study(e,args,2,id=>preferences.removeAnnotation(id,args[1]));},
  getOpenDocuments(){
   const map=new Map();
   for(const [key,lease] of leases)if(lease.format==='pdf'){
    const doc=preferences.registerDocument({fingerprint:lease.fingerprint,title:lease.title,format:'pdf'});
    if(!map.has(doc.id))map.set(doc.id,key);
   }return map;
  },
  async saveAnnotatedCopy(e,...args){
   if(!authorized(e,getWindow())||args.length!==2||typeof args[0]!=='string'||!(args[1] instanceof Uint8Array))return fail('Solicitação inválida.');
   const lease=leases.get(args[0]),bytes=Buffer.from(args[1].buffer,args[1].byteOffset,args[1].byteLength);
   if(lease?.format!=='pdf'||lease.size>30*MIB||bytes.length<=lease.size||bytes.length>40*MIB||createHash('sha256').update(bytes.subarray(0,lease.size)).digest('hex')!==lease.fingerprint)return fail('Cópia inválida: original não preservado ou limite excedido.');
   if(saving)return fail('Uma gravação já está em andamento.');saving=true;
   try{
    const result=await dialog.showSaveDialog(getWindow(),{title:'Salvar como — PDF com anotações',defaultPath:lease.title.replace(/\.pdf$/i,'')+'_anotado.pdf',filters:[{name:'PDF',extensions:['pdf']}]});
    if(result.canceled)return {ok:true,value:{canceled:true}};
    if(!authorized(e,getWindow())||leases.get(args[0])!==lease)return fail('Gravação cancelada.');
    await writeNew(result.filePath,bytes,'pdf');return {ok:true,value:{canceled:false,name:basename(result.filePath)}};
   }catch(err){return fail(err.code==='EEXIST'?'O arquivo já existe. Escolha um nome novo; o original não será sobrescrito.':'Não foi possível salvar a cópia PDF.');}
   finally{saving=false;}
  },
  hasPdf:id=>leases.get(id)?.format==='pdf',
  reset(){generation++;leases.clear();},
  open:(e,...args)=>open(e,args,'pdf'),
  openDocuments:(e,...args)=>args.length===2?open(e,[args[0]],args[1]):fail('Solicitação inválida.'),
  dropDocuments(e,...args){
   const [slots,paths]=args;
   if(args.length!==2||!Array.isArray(paths)||paths.length<1||paths.length>64||paths.some(p=>typeof p!=='string'||p.length>32767||p.includes('\0')||!isAbsolute(p)))return fail('Arquivos arrastados inválidos.');
   return open(e,[slots],'all',paths);
  },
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
