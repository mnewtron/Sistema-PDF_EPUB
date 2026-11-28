'use strict';
// F4-01: generate only known, empty PDF page objects. No parsing arbitrary input,
// shell, filesystem path or raw PDF bytes received from the renderer.
const fs=require('node:fs'),path=require('node:path'),{randomBytes}=require('node:crypto'),{authorized}=require('./preferences-ipc.cjs');
const PAPER=Object.freeze({A4:[595.28,841.89],A5:[419.53,595.28],Letter:[612,792],Legal:[612,1008]});
const MAX_PAGES=200;
function validateOptions(options){
 if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).sort().join(',')!=='orientation,pages,paper'
 ||!Object.hasOwn(PAPER,options.paper)||typeof options.paper!=='string'||!['portrait','landscape'].includes(options.orientation)
 ||!Number.isSafeInteger(options.pages)||options.pages<1||options.pages>MAX_PAGES)throw Error('Opções de criação inválidas.');
 return {paper:options.paper,orientation:options.orientation,pages:options.pages};
}
function blankPdf(raw){
 const {paper,orientation,pages}=validateOptions(raw);
 const [w,h]=orientation==='portrait'?PAPER[paper]:[...PAPER[paper]].reverse();
 // Shared empty content stream. Object numbers and MediaBox are generated solely
 // from bounded integers and allowlisted dimensions; no user strings in PDF syntax.
 const kids=Array.from({length:pages},(_,i)=>`${i+4} 0 R`).join(' ');
 const objects=['<< /Type /Catalog /Pages 2 0 R >>',
 `<< /Type /Pages /Count ${pages} /Kids [${kids}] >>`,
 '<< /Length 0 >>\nstream\nendstream'];
 for(let i=0;i<pages;i++)objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << >> /Contents 3 0 R >>`);
 let pdf='%PDF-1.4\n',offsets=[0];
 for(const [i,obj] of objects.entries()){offsets.push(Buffer.byteLength(pdf,'ascii'));pdf+=`${i+1} 0 obj\n${obj}\nendobj\n`;}
 const xref=Buffer.byteLength(pdf,'ascii');
 pdf+=`xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
 for(const offset of offsets.slice(1))pdf+=`${String(offset).padStart(10,'0')} 00000 n \n`;
 const id=randomBytes(16).toString('hex');
 pdf+=`trailer\n<< /Size ${offsets.length} /Root 1 0 R /ID [<${id}> <${id}>] >>\nstartxref\n${xref}\n%%EOF\n`;
 return Buffer.from(pdf,'ascii');
}
function writeBlankPdf(destination,options){
 const bytes=blankPdf(options);
 if(typeof destination!=='string'||!path.isAbsolute(destination)||destination.startsWith('\\')||destination.startsWith('//')||path.extname(destination).toLowerCase()!=='.pdf')throw Error('Destino inválido.');
 const parent=path.dirname(destination);
 for(let p=parent;;p=path.dirname(p)){
  const stat=fs.lstatSync(p);if(stat.isSymbolicLink()||!stat.isDirectory())throw Error('Pasta de destino inválida.');
  if(path.dirname(p)===p)break;
 }
 if(fs.existsSync(destination))throw Error('Arquivo já existe.');
 const dir=fs.mkdtempSync(path.join(parent,'.mr-create-'));
 try{
  const staged=path.join(dir,'novo.pdf');const fd=fs.openSync(staged,'wx',0o600);
  try{fs.writeFileSync(fd,bytes);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
  // Exclusive final publication, even if another process created the name.
  fs.linkSync(staged,destination);return bytes.length;
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
function createPdfCreator({dialog,getWindow}){
 let busy=false;
 return async(e,...args)=>{
  if(!authorized(e,getWindow())||args.length!==1)return {ok:false,error:'Origem ou solicitação inválida.'};
  if(busy)return {ok:false,error:'Criação já está em andamento.'};
  let options;try{options=validateOptions(args[0]);}catch{return {ok:false,error:'Escolha papel, orientação e 1 a 200 páginas.'};}
  busy=true;
  try{
   const result=await dialog.showSaveDialog(getWindow(),{title:'Salvar novo PDF',defaultPath:'Novo_documento.pdf',filters:[{name:'Documento PDF',extensions:['pdf']}]});
   if(result.canceled)return {ok:true,value:{canceled:true}};
   if(!authorized(e,getWindow()))return {ok:false,error:'Criação cancelada.'};
   const bytes=writeBlankPdf(result.filePath,options);
   return {ok:true,value:{canceled:false,name:path.basename(result.filePath),pages:options.pages,bytes}};
  }catch(err){return {ok:false,error:err.code==='EEXIST'||err.message==='Arquivo já existe.'?'Escolha um novo nome. Nenhum arquivo existente será sobrescrito.':'Não foi possível criar o PDF. Escolha uma pasta local com espaço e permissões.'};}
  finally{busy=false;}
 };
}
module.exports={validateOptions,blankPdf,writeBlankPdf,createPdfCreator};
