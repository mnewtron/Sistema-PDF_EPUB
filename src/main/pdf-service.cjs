'use strict';
const fs=require('node:fs/promises'),{basename,dirname,extname,isAbsolute}=require('node:path'),{randomUUID,createHash}=require('node:crypto');
const {validateArchive,limits}=require('./epub-archive.cjs');
const {authorized}=require('./preferences-ipc.cjs');
const {writeNew}=require('./notebook.cjs');
const MIB=1024*1024,MAX_FILE=100*MIB,MAX_TOTAL=150*MIB,MAX_SELECTION=64;
const checkOpen=check=>{if(check&&!check())throw Error('Abertura cancelada.');};
async function readFile(path,limit,max,check){
 checkOpen(check);
 const h=await fs.open(path,'r');
 try{
  const s=await h.stat();
  if(!s.isFile()||s.size<8||s.size>max||s.size>limit)throw Error('Limite de tamanho ou arquivo inválido.');
  checkOpen(check);const b=Buffer.alloc(s.size);let pos=0;
  while(pos<b.length){checkOpen(check);const {bytesRead}=await h.read(b,pos,Math.min(MIB,b.length-pos),pos);if(!bytesRead)throw Error('Arquivo mudou durante a leitura.');pos+=bytesRead;}
  checkOpen(check);const after=await h.stat();
  if(after.size!==s.size||after.mtimeMs!==s.mtimeMs)throw Error('Arquivo mudou durante a leitura.');
  return b;
 }finally{await h.close();}
}
async function readPdf(path,limit,check){
 const b=await readFile(path,limit,MAX_FILE,check);
 if(!b.subarray(0,1024).includes(Buffer.from('%PDF-')))throw Error('Cabeçalho PDF ausente.');
 return new Uint8Array(b.buffer,b.byteOffset,b.byteLength);
}
async function readEpub(path,limit,check){
 const b=await readFile(path,limit,limits.compressed,check);
 checkOpen(check);await validateArchive(b);checkOpen(check);
 return b;
}
function createPdfService(dialog,getWindow,preferences){
 const leases=new Map();let busy=false,generation=0,saving=false;
 const fail=error=>({ok:false,error});
 async function open(e,args,mode,dropped,expected,external=false){
   if(!authorized(e,getWindow())||args.length!==1||!Number.isInteger(args[0])||args[0]<1||args[0]>5)return fail('Solicitação inválida.');
   if(!['pdf','epub','all'].includes(mode))return fail('Formato inválido.');
   if(busy)return fail('Uma abertura já está em andamento.');
   busy=true;const epoch=generation;const files=[],errors=[];const live=()=>epoch===generation;
   const canceled=()=>{for(const f of files)leases.delete(f.id);return fail('Abertura cancelada.');};
   try{
    const result=dropped?{canceled:false,filePaths:dropped}:await dialog.showOpenDialog(getWindow(),{properties:['openFile','multiSelections'],filters:mode==='all'?[{name:'PDF e EPUB',extensions:['pdf','epub']},{name:'PDF',extensions:['pdf']},{name:'EPUB',extensions:['epub']}]:[{name:mode.toUpperCase(),extensions:[mode]}],defaultPath:(mode==='epub'?preferences.getEpubDirectory():preferences.getPdfDirectory())||undefined});
    if(!live())return canceled();
    if(result.canceled)return {ok:true,value:{files,errors}};
    if(!Array.isArray(result.filePaths)||result.filePaths.length>MAX_SELECTION||result.filePaths.some(p=>typeof p!=='string'||p.length>32767||p.includes('\0')||!isAbsolute(p)))return fail('Selecione até 64 arquivos locais por vez.');
    for(const path of [...new Set(result.filePaths)]){
     if(!live())return canceled();
     if(files.length>=args[0]||leases.size>=5){errors.push('Limite de cinco abas atingido.');break;}
     try{
      if(external)await require('./external-pdf.cjs').regularExternal(path);
      const format=extname(path).toLowerCase().slice(1);
      if(!['pdf','epub'].includes(format)||(mode!=='all'&&mode!==format))throw Error('Extensão inválida.');
      const used=[...leases.values()].reduce((a,b)=>a+b.size,0);
      const raw=format==='pdf'?await readPdf(path,MAX_TOTAL-used,live):await readEpub(path,MAX_TOTAL-used,live);
      if(!live())return canceled();
      const bytes=new Uint8Array(raw.buffer,raw.byteOffset,raw.byteLength);
      const fingerprint=createHash('sha256').update(raw).digest('hex');
      if(expected&&(expected.fingerprint!==fingerprint||expected.format!==format))throw Error('Revisão diferente.');
      if(format==='epub'&&[...leases.values()].some(x=>x.format==='epub'&&x.fingerprint===fingerprint)){errors.push(basename(path).slice(0,200)+': livro já aberto.');continue;}
      if(!live())return canceled();
      const id=randomUUID();leases.set(id,{size:bytes.length,format,fingerprint,title:basename(path).slice(0,300),path});files.push({id,name:basename(path),bytes,format});
      try{if(expected)continue;if(format==='epub')preferences.setEpubDirectory(dirname(path));else preferences.setPdfDirectory(dirname(path));if(mode==='all')preferences.setPdfDirectory(dirname(path));}catch{}
     }catch(err){if(!live())return canceled();errors.push(basename(path).slice(0,200)+': '+(expected?'Arquivo indisponível, alterado ou acima do limite de memória. Abra manualmente e adicione a referência correta.':err.message==='Cabeçalho PDF ausente.'?err.message:'Documento inválido, protegido ou limite de memória atingido.'));}
    }
    if(!live())return canceled();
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
  recordReading(e,...args){
   const lease=leases.get(args[0]);if(!authorized(e,getWindow())||args.length!==3||!lease)return fail('Documento fechado ou origem inválida.');
   try{if(lease.format==='epub')preferences.registerDocument({fingerprint:lease.fingerprint,title:lease.title,format:'epub'});return {ok:true,value:preferences.saveReading(lease,args[1],args[2])};}catch{return fail('Histórico não salvo. Apenas documentos locais e posições válidas.');}
  },
  listHistory(e,...args){if(!authorized(e,getWindow())||args.length!==0)return fail('Solicitação inválida.');try{return {ok:true,value:preferences.listHistory()};}catch{return fail('Falha no histórico.');}},
  clearHistory(e,...args){if(!authorized(e,getWindow())||args.length!==0)return fail('Solicitação inválida.');try{return {ok:true,value:preferences.clearHistory()};}catch{return fail('Falha ao limpar histórico.');}},
  catalog(e,...args){if(!authorized(e,getWindow())||args.length!==0)return fail('Solicitação inválida.');try{return {ok:true,value:preferences.catalog()};}catch{return fail('Falha ao consultar catálogo.');}},
  async openHistory(e,...args){
   if(!authorized(e,getWindow())||args.length!==2)return fail('Solicitação inválida.');
   try{const row=preferences.getHistory(args[1]);if(!row)return fail('Referência não encontrada.');return await open(e,[args[0]],row.format,[row.path],row);}catch{return fail('Referência inválida.');}
  },
  listLibrary(e,...args){
   if(!authorized(e,getWindow())||args.length!==0)return fail('Solicitação inválida.');
   try{return {ok:true,value:preferences.listLibrary()};}catch{return fail('Não foi possível consultar a biblioteca.');}
  },
  libraryOrganization(e,...args){
   if(!authorized(e,getWindow())||args.length!==0)return fail('Solicitação inválida.');
   try{return {ok:true,value:preferences.libraryOrganization()};}catch{return fail('Não foi possível consultar a organização.');}
  },
  changeLibraryOrganization(e,...args){
   if(!authorized(e,getWindow())||args.length!==1)return fail('Solicitação inválida.');
   try{return {ok:true,value:preferences.changeLibraryOrganization(args[0])};}
   catch(err){const messages=['Nome de coleção inválido.','Já existe uma coleção com esse nome.','Limite de 100 coleções.','Limite de 10 coleções por documento.','Coleção não encontrada.','Documento não cadastrado.'];return fail(messages.includes(err.message)?err.message:'Não foi possível alterar a organização.');}
  },
  libraryMetadata(e,...args){
   if(!authorized(e,getWindow())||args.length!==1)return fail('Solicitação inválida.');
   try{return {ok:true,value:preferences.libraryMetadata(args[0])};}catch{return fail('Não foi possível consultar os metadados.');}
  },
  addLibrary(e,...args){
   if(!authorized(e,getWindow())||![1,2].includes(args.length)||typeof args[0]!=='string')return fail('Solicitação inválida.');
   const lease=leases.get(args[0]);if(!lease)return fail('Abra o documento antes de adicioná-lo.');
   try{return {ok:true,value:preferences.addLibrary({fingerprint:lease.fingerprint,title:lease.title,format:lease.format,path:lease.path},args[1])};}
   catch{return fail('Não foi possível adicionar. Use um arquivo local; limite de 1.000 documentos.');}
  },
  removeLibrary(e,...args){
   if(!authorized(e,getWindow())||args.length!==1)return fail('Solicitação inválida.');
   try{return {ok:true,value:preferences.removeLibrary(args[0])};}catch{return fail('Não foi possível remover a referência.');}
  },
  openLibrary(e,...args){
   if(!authorized(e,getWindow())||args.length!==2||!Number.isInteger(args[0])||args[0]<1||args[0]>5)return fail('Solicitação inválida.');
   try{
    const row=preferences.getLibrary(args[1]);if(!row)return fail('Referência não encontrada.');
    if(!isAbsolute(row.path)||row.path.startsWith('\\')||row.path.startsWith('//'))return fail('Referência local inválida.');
    return open(e,[args[0]],row.format,[row.path],row);
   }catch{return fail('Referência inválida.');}
  },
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
   for(const [key,lease] of leases){
    const doc=preferences.registerDocument({fingerprint:lease.fingerprint,title:lease.title,format:lease.format});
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
  async saveOrganizedCopy(e,...args){
   if(!authorized(e,getWindow())||args.length!==2||typeof args[0]!=='string'||!(args[1] instanceof Uint8Array))return fail('Solicitação inválida.');
   const lease=leases.get(args[0]),bytes=Buffer.from(args[1].buffer,args[1].byteOffset,args[1].byteLength);
   if(lease?.format!=='pdf'||bytes.length<16||bytes.length>MAX_FILE||!bytes.subarray(0,8).toString('ascii').startsWith('%PDF-')||!bytes.subarray(-1024).includes(Buffer.from('%%EOF')))return fail('Cópia organizada inválida ou limite excedido.');
   if(saving)return fail('Uma gravação já está em andamento.');saving=true;
   try{
    const result=await dialog.showSaveDialog(getWindow(),{title:'Salvar como — PDF organizado',defaultPath:lease.title.replace(/\.pdf$/i,'')+'_organizado.pdf',filters:[{name:'PDF',extensions:['pdf']}]});
    if(result.canceled)return {ok:true,value:{canceled:true}};
    if(!authorized(e,getWindow())||leases.get(args[0])!==lease)return fail('Gravação cancelada.');
    const dest=result.filePath;
    if(typeof dest!=='string'||!isAbsolute(dest)||dest.startsWith('\\\\')||dest.startsWith('//')||extname(dest).toLowerCase()!=='.pdf')return fail('Escolha um PDF em disco local.');
    for(let p=dirname(dest);;p=dirname(p)){const st=await fs.lstat(p);if(st.isSymbolicLink()||!st.isDirectory())return fail('Pasta de destino inválida.');if(dirname(p)===p)break;}
    // The output is opaque bytes from isolated PDF.js; never parse it in main.
    await writeNew(dest,bytes,'pdf');return {ok:true,value:{canceled:false,name:basename(dest)}};
   }catch(err){return fail(err.code==='EEXIST'?'O arquivo já existe. Nenhum original será sobrescrito.':'Não foi possível salvar o PDF organizado.');}
   finally{saving=false;}
  },
  hasPdf:id=>leases.get(id)?.format==='pdf',
  reset(){generation++;leases.clear();},
  cancelOpen(e,...args){if(!authorized(e,getWindow())||args.length)return fail('Solicitação inválida.');if(busy)generation++;return {ok:true,value:busy};},
  resourceSnapshot(){return {openLeases:leases.size,leasedBytes:[...leases.values()].reduce((n,x)=>n+x.size,0),opening:busy};},
  open:(e,...args)=>open(e,args,'pdf'),
  openExternal:(e,slots,paths)=>open(e,[slots],'pdf',paths,undefined,true),
  openDocuments:(e,...args)=>args.length===2?open(e,[args[0]],args[1]):fail('Solicitação inválida.'),
  dropDocuments(e,...args){
   const [slots,paths]=args;
   if(args.length!==2||!Array.isArray(paths)||paths.length<1||paths.length>64||paths.some(p=>typeof p!=='string'||p.length>32767||p.includes('\0')||!isAbsolute(p)))return fail('Arquivos arrastados inválidos.');
   return open(e,[slots],'all',paths);
  },
  loadPdfView(e,...args){
   const lease=leases.get(args[0]);if(!authorized(e,getWindow())||args.length!==1||lease?.format!=='pdf')return fail('Origem ou documento inválido.');
   try{return {ok:true,value:preferences.getPdfView(lease.fingerprint)};}catch{return fail('Falha ao ler ajuste PDF.');}
  },
  savePdfView(e,...args){
   const lease=leases.get(args[0]);if(!authorized(e,getWindow())||args.length!==2||lease?.format!=='pdf')return fail('Origem ou documento inválido.');
   try{return {ok:true,value:preferences.setPdfView(lease.fingerprint,args[1])};}catch{return fail('Ajuste PDF inválido ou não salvo.');}
  },
  listEpubMarks(e,...args){
   const lease=leases.get(args[0]);if(!authorized(e,getWindow())||args.length!==1||lease?.format!=='epub')return fail('Origem ou EPUB inválido.');
   try{return {ok:true,value:preferences.listEpubMarks(lease.fingerprint)};}catch{return fail('Não foi possível ler as marcações EPUB.');}
  },
  changeEpubMarks(e,...args){
   const lease=leases.get(args[0]);if(!authorized(e,getWindow())||args.length!==2||lease?.format!=='epub')return fail('Origem ou EPUB inválido.');
   try{const marks=preferences.changeEpubMarks(lease.fingerprint,args[1]);preferences.registerDocument({fingerprint:lease.fingerprint,title:lease.title,format:'epub'});return {ok:true,value:marks};}
   catch(err){return fail(err.message==='Limite de 500 marcações por EPUB.'?err.message:'Não foi possível salvar a alteração EPUB.');}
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
