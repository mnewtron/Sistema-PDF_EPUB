'use strict';
// F4-02: bounded encoded input; only the isolated renderer decodes original images.
// The main process verifies headers and writes known PDF syntax; no native editing.
const fs=require('node:fs/promises'),path=require('node:path'),{randomBytes}=require('node:crypto');
const {authorized}=require('./preferences-ipc.cjs'),{writeNew}=require('./notebook.cjs');
const {validateOptions}=require('./pdf-create.cjs');
const MiB=1048576,MAX_IMAGES=200,MAX_SOURCE=100*MiB,MAX_FILE=10*MiB,MAX_BATCH=90*MiB,MAX_PIXELS=64000000,MAX_SIDE=16384,OUTPUT_SIDE=2400;
const PAPER={A4:[595.28,841.89],A5:[419.53,595.28],Letter:[612,792],Legal:[612,1008]};
const bad=(message='Cabeçalho ou estrutura da imagem inválida.')=>{throw Error(message);};
const localPath=file=>typeof file==='string'&&path.isAbsolute(file)&&!file.startsWith('\\\\')&&!file.startsWith('//');
function dimensions(w,h,maxSide=MAX_SIDE,maxPixels=MAX_PIXELS){
 if(!Number.isSafeInteger(w)||!Number.isSafeInteger(h)||w<1||h<1||w>maxSide||h>maxSide||w*h>maxPixels)bad('Dimensões não suportadas: '+w+' × '+h+' px (limite de '+maxSide+' px por lado e '+Math.floor(maxPixels/1000000)+' megapixels).');
 return {width:w,height:h};
}
function pngInfo(b){
 if(b.length<33||!b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||b.readUInt32BE(8)!==13||b.toString('ascii',12,16)!=='IHDR')bad();
 return {...dimensions(b.readUInt32BE(16),b.readUInt32BE(20)),mime:'image/png'};
}
function jpegInfo(b,output=false){
 if(b.length<15||b[0]!==255||b[1]!==216)bad('Assinatura JPEG inválida.');
 // Some cameras and messaging tools append data after EOI. Validate a marker
 // after SOF for source images, but require exact terminal EOI for renderer output.
 const eoi=b.lastIndexOf(Buffer.from([255,217]));
 if(eoi<0||(output&&eoi!==b.length-2))bad('JPEG incompleto: marcador final ausente.');
 // Walk the bounded segment headers only; no entropy or pixel decoding in main.
 let i=2;
 while(i<b.length-3){
  if(b[i++]!==255)bad();
  while(i<b.length&&b[i]===255)i++;
  const m=b[i++];if(i+2>b.length||m===0||m===216||m===217||m===218||m===1||(m>=208&&m<=215))bad();
  const len=b.readUInt16BE(i);if(len<2||i+len>b.length)bad();
  if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(m)){
   if(len<8||len!==8+3*b[i+7]||eoi<i+len||b[i+2]!==8||![1,3,4].includes(b[i+7]))bad('Variante JPEG não suportada.');
   if(output&&(m!==192||b[i+7]!==3))bad();
   return {...dimensions(b.readUInt16BE(i+5),b.readUInt16BE(i+3),output?OUTPUT_SIDE:MAX_SIDE,output?OUTPUT_SIDE**2:MAX_PIXELS),mime:'image/jpeg'};
  }
  i+=len;
 }
 bad();
}
async function readImage(file,remaining=MAX_SOURCE){
 if(!localPath(file))bad('Selecione um arquivo em disco local.');
 const ext=path.extname(file).toLowerCase();if(!['.jpg','.jpeg','.png'].includes(ext))bad('Extensão não suportada; use JPG, JPEG ou PNG.');
 const before=await fs.lstat(file);
 if(!before.isFile()||before.isSymbolicLink())bad('Arquivo não regular; copie a imagem para uma pasta local.');
 if(before.size<15)bad('Arquivo vazio ou incompleto.');
 if(before.size>MAX_SOURCE||before.size>remaining)bad('Arquivo de '+(before.size/MiB).toFixed(2)+' MiB excede o limite de 100 MiB por imagem.');
 const handle=await fs.open(file,'r');
 try{
  const s=await handle.stat();if(!s.isFile()||s.size!==before.size||s.mtimeMs!==before.mtimeMs||s.ino!==before.ino||s.dev!==before.dev)bad('Arquivo alterado durante a seleção.');
  const b=Buffer.alloc(s.size);let p=0;
  while(p<b.length){const {bytesRead}=await handle.read(b,p,b.length-p,p);if(!bytesRead)bad('Leitura incompleta.');p+=bytesRead;}
  const after=await handle.stat();if(after.size!==s.size||after.mtimeMs!==s.mtimeMs)bad('Arquivo alterado durante a leitura.');
  // An incorrect extension alone must not reject a supported image signature.
  const info=b[0]===255&&b[1]===216?jpegInfo(b):b[0]===137&&b[1]===80?pngInfo(b):bad('Conteúdo não é JPEG nem PNG.');
  return {name:path.basename(file).slice(0,240),...info,bytes:new Uint8Array(b.buffer,b.byteOffset,b.byteLength)};
 }finally{await handle.close();}
}
function sourceError(err){
 if(err?.code==='ENOENT')return 'Arquivo não localizado; verifique se está disponível localmente.';
 if(['EACCES','EPERM','EBUSY'].includes(err?.code))return 'Sem acesso de leitura; verifique permissões ou se o arquivo está em uso.';
 if(err?.code)return 'Falha de leitura ('+String(err.code).slice(0,32)+').';
 return err instanceof Error?err.message:'Falha de leitura.';
}
function validateJob(job){
 if(!job||typeof job!=='object'||Array.isArray(job)||Object.keys(job).sort().join(',')!=='images,margin,orientation,paper'||!Array.isArray(job.images)||job.images.length<1||job.images.length>MAX_IMAGES||![0,10,20].includes(job.margin))throw Error('Configuração inválida.');
 validateOptions({paper:job.paper,orientation:job.orientation,pages:job.images.length});
 let total=0;
 const images=job.images.map(bytes=>{
  if(!(bytes instanceof Uint8Array)||bytes.byteLength<15||bytes.byteLength>MAX_FILE||(total+=bytes.byteLength)>MAX_BATCH)bad();
  const b=Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength),info=jpegInfo(b,true);
  return {bytes:b,...info};
 });
 return {paper:job.paper,orientation:job.orientation,margin:job.margin,images};
}
function makeImagePdf(job){
 const {paper,orientation,margin,images}=validateJob(job),[w,h]=orientation==='portrait'?PAPER[paper]:[...PAPER[paper]].reverse(),pad=margin*72/25.4;
 const ascii=x=>Buffer.from(x,'ascii'),fmt=n=>n.toFixed(4),stream=(dict,b)=>Buffer.concat([ascii('<< '+dict+' /Length '+b.length+' >>\nstream\n'),b,ascii('\nendstream')]);
 const kids=images.map((_,i)=>3+i*3+' 0 R').join(' ');
 const objects=[ascii('<< /Type /Catalog /Pages 2 0 R >>'),ascii('<< /Type /Pages /Count '+images.length+' /Kids ['+kids+'] >>')];
 for(const [i,img] of images.entries()){
  const page=3+i*3,scale=Math.min((w-2*pad)/img.width,(h-2*pad)/img.height),iw=img.width*scale,ih=img.height*scale;
  const content=ascii('q\n'+fmt(iw)+' 0 0 '+fmt(ih)+' '+fmt((w-iw)/2)+' '+fmt((h-ih)/2)+' cm\n/Im0 Do\nQ\n');
  objects.push(ascii('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+w+' '+h+'] /Resources << /XObject << /Im0 '+(page+2)+' 0 R >> >> /Contents '+(page+1)+' 0 R >>'),stream('',content),stream('/Type /XObject /Subtype /Image /Width '+img.width+' /Height '+img.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode',img.bytes));
 }
 const chunks=[Buffer.from('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n','latin1')],offsets=[0];let offset=chunks[0].length;
 for(let i=0;i<objects.length;i++){
  offsets.push(offset);
  const prefix=ascii((i+1)+' 0 obj\n'),suffix=ascii('\nendobj\n');
  chunks.push(prefix,objects[i],suffix);offset+=prefix.length+objects[i].length+suffix.length;
 }
 const id=randomBytes(16).toString('hex');
 chunks.push(ascii('xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R /ID [<'+id+'> <'+id+'>] >>\nstartxref\n'+offset+'\n%%EOF\n'));
 return Buffer.concat(chunks);
}
function createImagePdfService({dialog,getWindow}){
 let busy=false,selection=null;const fail=error=>({ok:false,error});
 return {
  async choose(e,...args){
   if(!authorized(e,getWindow())||args.length!==0||busy)return fail('Solicitação inválida ou operação em andamento.');
   busy=true;
   try{
    selection=null;
    const result=await dialog.showOpenDialog(getWindow(),{title:'Escolher imagens JPG / PNG',properties:['openFile','multiSelections'],filters:[{name:'Imagens JPG e PNG',extensions:['jpg','jpeg','png']}]});
    if(result.canceled)return {ok:true,value:{canceled:true,files:[],grant:null}};
    if(!authorized(e,getWindow())||!Array.isArray(result.filePaths)||result.filePaths.length<1||result.filePaths.length>MAX_IMAGES)return fail('Selecione de 1 a 200 imagens.');
    if(result.filePaths.some(file=>!localPath(file)))return fail('Selecione arquivos em disco local.');
    const grant=randomBytes(24).toString('hex');
    // Only the chooser can grant paths; source bytes are transferred separately,
    // one file at a time. No renderer input can specify arbitrary paths.
    selection={grant,frame:e.senderFrame,paths:result.filePaths.slice(),next:0,expires:Date.now()+30*60*1000};
    return {ok:true,value:{canceled:false,grant,files:selection.paths.map(file=>({name:path.basename(file).slice(0,240)}))}};
   }catch{return fail('Não foi possível selecionar as imagens.');}finally{busy=false;}
  },
  async read(e,...args){
   if(!authorized(e,getWindow())||args.length!==2||busy||!selection||selection.frame!==e.senderFrame||selection.grant!==args[0]||selection.next!==args[1]||selection.expires<Date.now())return fail('Seleção inválida ou expirada. Selecione as imagens novamente.');
   busy=true;
   const current=selection,file=current.paths[current.next];
   try{
    const item=await readImage(file);
    if(!authorized(e,getWindow())||selection!==current){selection=null;return fail('Seleção cancelada.');}
    current.next++;current.expires=Date.now()+30*60*1000;
    if(current.next>=current.paths.length)selection=null;
    return {ok:true,value:item};
   }catch(err){selection=null;return fail('Imagem rejeitada: '+path.basename(file).slice(0,240)+'. '+sourceError(err));}
   finally{busy=false;}
  },
  release(e,...args){
   if(!authorized(e,getWindow())||args.length!==1||busy)return fail('Solicitação inválida.');
   if(selection?.grant===args[0]&&selection.frame===e.senderFrame)selection=null;
   return {ok:true,value:null};
  },
  async save(e,...args){
   if(!authorized(e,getWindow())||args.length!==1||busy)return fail('Solicitação inválida ou operação em andamento.');
   busy=true;
   try{
    let b;try{b=makeImagePdf(args[0]);}catch{return fail('Imagens ou configuração inválidas.');}
    const result=await dialog.showSaveDialog(getWindow(),{title:'Salvar PDF de imagens',defaultPath:'Imagens.pdf',filters:[{name:'Documento PDF',extensions:['pdf']}]});
    if(result.canceled)return {ok:true,value:{canceled:true}};
    if(!authorized(e,getWindow()))return fail('Criação cancelada.');
    const dest=result.filePath;
    if(!localPath(dest)||path.extname(dest).toLowerCase()!=='.pdf')return fail('Destino inválido.');
    for(let p=path.dirname(dest);;p=path.dirname(p)){const s=await fs.lstat(p);if(s.isSymbolicLink()||!s.isDirectory())return fail('Pasta de destino inválida.');if(path.dirname(p)===p)break;}
    await writeNew(dest,b,'pdf');
    return {ok:true,value:{canceled:false,name:path.basename(dest),pages:args[0].images.length,bytes:b.length}};
   }catch(err){return fail(err.code==='EEXIST'?'Escolha um novo nome. Nenhum arquivo existente será sobrescrito.':'Não foi possível salvar. Escolha uma pasta local com espaço e permissões.');}
   finally{busy=false;}
  }
 };
}
module.exports={pngInfo,jpegInfo,validateJob,makeImagePdf,readImage,createImagePdfService};
