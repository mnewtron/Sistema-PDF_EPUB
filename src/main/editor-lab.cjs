'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{spawn}=require('node:child_process'),{authorized}=require('./preferences-ipc.cjs');
const ROOT=path.resolve(__dirname,'../..');
const FIXTURE=path.join(ROOT,'resources/fixtures/editor_lab_texto.pdf');
const SOURCE_SHA='8e79354dc54c4cf7a1b2a3c25b2bdfa4d397ded8806a831fcb6c7d5c17a30714';
const ORIGINAL='Status: EM REVISAO';
const IDS=[3,4,5,8];
const FONTS=['Helvetica','Helvetica-Bold','Helvetica-Oblique','Helvetica-BoldOblique','Times-Roman','Times-Bold','Times-Italic','Times-BoldItalic','Courier','Courier-Bold','Courier-Oblique','Courier-BoldOblique'];
const validText=t=>typeof t==='string'&&t.length>0&&t.length<=80&&!!t.trim()&&!/[\p{C}\p{Zl}\p{Zp}]/u.test(t);
const within=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
function validateEdit(e){
 if(!e||typeof e!=='object'||Array.isArray(e)||Object.keys(e).sort().join(',')!=='color,dx,dy,font,id,size,text'||!IDS.includes(e.id)||!validText(e.text)||!FONTS.includes(e.font)||typeof e.color!=='string'||!/^#[0-9a-fA-F]{6}$/.test(e.color)||!within(e.size,6,48)||!within(e.dx,-200,200)||!within(e.dy,-200,200))throw Error('Propriedades de edição inválidas.');
 return {id:e.id,text:e.text,font:e.font,size:e.size,color:e.color.toLowerCase(),dx:e.dx,dy:e.dy};
}
const IMAGE_INITIAL=[{id:1,asset:'azul',x:60,y:500,width:180,height:108}];
const IMAGE_HASHES={
 'MarcialReader_imagens_teste.pdf':'f4ee5c3cc9557d9fa97dba4659dc17ab6c5eadb7eb72a54274c2f396fc5a0a7d',
 'imagem_azul.jpg':'5794a98988733b558521d1b9108af505b66dbf3c833a3a4997652ae8c4415f50',
 'imagem_verde.jpg':'4779b4e63e2e61a26bdd7414d59bdcf1d5e5b3d47d6b5f4ee2e781ec1505fe16'};
function validateImages(input){
 if(!Array.isArray(input)||input.length>3)throw Error('Limite: três imagens sintéticas.');
 const images=input.map(o=>{
  if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).sort().join(',')!=='asset,height,id,width,x,y'||![1,2,3].includes(o.id)||!['azul','verde'].includes(o.asset)||!within(o.x,0,595)||!within(o.y,0,842)||!within(o.width,24,300)||!within(o.height,24,300)||o.x+o.width>595||o.y+o.height>842)throw Error('Geometria ou ativo inválido.');
  return {id:o.id,asset:o.asset,x:o.x,y:o.y,width:o.width,height:o.height};
 }).sort((a,b)=>a.id-b.id);
 if(new Set(images.map(o=>o.id)).size!==images.length)throw Error('Imagens duplicadas.');
 return images;
}
const fail=error=>({ok:false,error});
const ok=value=>({ok:true,value});
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function validateJob(job){
 if(!job||typeof job!=='object'||Array.isArray(job)||job.version!==1)throw Error('Solicitação inválida.');
 const keys=Object.keys(job).sort().join(',');
 if(keys==='operation,version'&&['preview','inspect','image-inspect'].includes(job.operation))return {version:1,operation:job.operation};
 if(keys==='images,operation,version'&&job.operation==='image-edit'){
  const images=validateImages(job.images);
  if(JSON.stringify(images)===JSON.stringify(IMAGE_INITIAL))throw Error('Use restaurar para voltar ao original.');
  return {version:1,operation:'image-edit',images};
 }
 if(keys==='edits,operation,version'&&job.operation==='format'){
  if(!Array.isArray(job.edits)||job.edits.length<1||job.edits.length>4)throw Error('Quantidade de objetos inválida.');
  const edits=job.edits.map(validateEdit).sort((a,b)=>a.id-b.id);
  if(new Set(edits.map(e=>e.id)).size!==edits.length)throw Error('Objetos repetidos.');
  return {version:1,operation:'format',edits};
 }
 if(keys!=='operation,text,version'||job.operation!=='replace'||typeof job.text!=='string'||job.text.length>80||!job.text.trim()||job.text===ORIGINAL||/[\p{C}\p{Zl}\p{Zp}]/u.test(job.text))throw Error('Informe uma linha de texto nova, de até 80 caracteres.');
 return {version:1,operation:'replace',text:job.text};
}
function decodeBase64(s,max){
 if(typeof s!=='string'||s.length>Math.ceil(max/3)*4||!/^[A-Za-z0-9+/]+={0,2}$/.test(s))throw Error('Resposta inválida.');
 const b=Buffer.from(s,'base64');if(!b.length||b.length>max||b.toString('base64')!==s)throw Error('Resposta inválida.');return b;
}
function validateResult(raw,job){
 if(!raw||raw.ok!==true||!raw.value)throw Error('O motor recusou a operação. Confira o texto e o runtime.');
 const v=raw.value,extended=['inspect','format'].includes(job.operation),imageMode=['image-inspect','image-edit'].includes(job.operation),edited=['replace','format','image-edit'].includes(job.operation);
 const keys=['edited','originalPreserved','page2Preserved','pages','previews','text','version',...(edited?['pdf']:[]),...(extended?['objects']:[]),...(imageMode?['images']:[])].sort().join(',');
 if(Object.keys(v).sort().join(',')!==keys||v.version!==1||v.pages!==2||v.edited!==edited||(!extended&&v.text!==(imageMode?'':edited?job.text:ORIGINAL))||v.originalPreserved!==true||v.page2Preserved!==true||!Array.isArray(v.previews)||v.previews.length!==2)throw Error('Resposta do motor não corresponde ao pedido.');
 const previews=v.previews.map(s=>{const b=decodeBase64(s,2*1024*1024);if(b.length<33||!b.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))||b.readUInt32BE(16)>1200||b.readUInt32BE(20)>1200||!b.readUInt32BE(16)||!b.readUInt32BE(20))throw Error('Prévia inválida.');return 'data:image/png;base64,'+s;});
 const pdf=edited?decodeBase64(v.pdf,1024*1024):null;
 if(pdf&&!pdf.subarray(0,5).equals(Buffer.from('%PDF-')))throw Error('Saída PDF inválida.');
 let objects;
 if(extended){
  if(!Array.isArray(v.objects)||v.objects.length!==IDS.length)throw Error('Lista de objetos inválida.');
  objects=v.objects.map((o,i)=>{
   if(!o||Object.keys(o).sort().join(',')!=='color,dx,dy,font,id,rect,size,text'||o.id!==IDS[i]||!Array.isArray(o.rect)||o.rect.length!==4||!o.rect.every(x=>within(x,0,1))||o.rect[2]<=0||o.rect[3]<=0||o.rect[0]+o.rect[2]>1.000001||o.rect[1]+o.rect[3]>1.000001)throw Error('Geometria de seleção inválida.');
   const {rect,...props}=o;const e=validateEdit(props);
   const requested=job.edits?.find(x=>x.id===e.id);
   if(requested&&Object.keys(requested).some(k=>k==='size'?Math.abs(requested[k]-e[k])>.035:requested[k]!==e[k]))throw Error('Propriedades não correspondem ao pedido.');
   if(!requested&&(e.dx!==0||e.dy!==0))throw Error('Posição inesperada.');
   return {...e,rect};
  });
  if(v.text!==objects.find(x=>x.id===4).text)throw Error('Texto inesperado.');
 }
 let images;
 if(imageMode){
  images=validateImages(v.images);
  const expected=edited?job.images:IMAGE_INITIAL;
  if(JSON.stringify(images)!==JSON.stringify(expected))throw Error('Imagens não correspondem ao pedido.');
 }
 return {view:{version:1,edited,text:v.text,pages:2,previews,originalPreserved:true,page2Preserved:true,...(extended?{objects}:{}),...(imageMode?{images}:{})},pdf};
}
function verifyFixture(){if(!fs.lstatSync(FIXTURE).isFile()||sha(fs.readFileSync(FIXTURE))!==SOURCE_SHA)throw Error('Fixture alterada; laboratório bloqueado.');}
function verifyAssets(){verifyFixture();for(const [name,hash] of Object.entries(IMAGE_HASHES)){
 const f=path.join(ROOT,'resources/fixtures/editor_lab_images',name);
 if(!fs.lstatSync(f).isFile()||sha(fs.readFileSync(f))!==hash)throw Error('Fixture ou ativo de imagem alterado.');
}}
function startWorker(job){
 if(process.platform!=='win32'||process.arch!=='x64')throw Error('Laboratório disponível no Windows x64.');
 verifyAssets();
 const base=path.join(ROOT,'saida/editor-f501'),python=path.join(base,'python/python.exe');
 const pinned=[['python/python.exe','d718435b892db4ad5b547d12fec61be7baa7faf7a58d857ea58053be24c7a000'],['python/python314.dll','d8a06cc6ca3348925ea29e343e1c5c5895fe0bb433ff913e1cee44caf358aa6a'],['packages/pypdfium2_raw/pdfium.dll','42d87f68957d745ce9377dfb1d8d63691e19082a7ec29ff421d22779d3142b29']];
 for(const [name,hash] of pinned){const f=path.join(base,name);if(!fs.existsSync(f)||!fs.lstatSync(f).isFile()||sha(fs.readFileSync(f))!==hash)throw Error('Runtime privado ausente ou divergente. Execute preparar_editor_f501.py.');}
 const env={};for(const k of ['SystemRoot','WINDIR','TEMP','TMP'])if(process.env[k])env[k]=process.env[k];
 env.PATH=path.dirname(python)+path.delimiter+path.join(env.SystemRoot,'System32');
 const child=spawn(python,['-I','-B',path.join(__dirname,'editor-lab/worker.py')],{cwd:path.dirname(python),env,shell:false,windowsHide:true,stdio:['pipe','pipe','pipe']});
 let canceled=false,reason='',settled=false;
 const promise=new Promise((resolve,reject)=>{
  let total=0,errTotal=0,parts=[];
  const stop=msg=>{reason=reason||msg;child.kill();};
  const timer=setTimeout(()=>stop('Tempo limite de edição excedido.'),30000);
  const finish=(err,value)=>{if(settled)return;settled=true;clearTimeout(timer);err?reject(err):resolve(value);};
  child.stdout.on('data',b=>{total+=b.length;if(total>6*1024*1024){stop('Resposta do motor excedeu o limite.');return;}parts.push(b);});
  child.stderr.on('data',b=>{errTotal+=b.length;if(errTotal>65536)stop('Saída de diagnóstico excedeu o limite.');});
  child.stdin.on('error',()=>{});
  child.on('error',()=>finish(Error('Não foi possível iniciar o motor privado.')));
  child.on('close',code=>{
   if(canceled||reason)return finish(Error(reason||'Operação cancelada.'));
   try{
    const raw=JSON.parse(Buffer.concat(parts).toString('utf8'));
    if(code!==0){throw Error(typeof raw.error==='string'?raw.error.slice(0,240):'Motor interrompido.');}
    verifyAssets();finish(null,validateResult(raw,job));
   }catch(e){finish(e);}
  });
  child.stdin.end(JSON.stringify(job),'utf8');
 });
 return {promise,cancel:()=>{canceled=true;child.kill();}};
}
function publishCopy(destination,bytes){
 if(typeof destination!=='string'||!path.isAbsolute(destination)||destination.startsWith('\\')||destination.startsWith('//')||path.extname(destination).toLowerCase()!=='.pdf')throw Error('Destino inválido.');
 const parent=path.dirname(destination);
 for(let p=parent;;p=path.dirname(p)){const s=fs.lstatSync(p);if(s.isSymbolicLink()||!s.isDirectory())throw Error('Pasta de destino inválida.');if(path.dirname(p)===p)break;}
 if(fs.existsSync(destination))throw Error('Já existe um arquivo com esse nome.');
 const dir=fs.mkdtempSync(path.join(parent,'.mr-editor-'));
 try{const file=path.join(dir,'copy.pdf'),fd=fs.openSync(file,'wx',0o600);try{fs.writeFileSync(fd,bytes);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
 fs.linkSync(file,destination);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
function createEditorLab({dialog,getWindow,launch=startWorker}){
 let job=null,prepared=null,generation=0,saving=false;
 const reset=()=>{generation++;prepared=null;job?.cancel();};
 return {
  reset,
  async run(e,...args){
   if(!authorized(e,getWindow())||args.length!==1)return fail('Origem ou solicitação inválida.');
   if(job||saving)return fail('Aguarde a operação em andamento.');
   let request;try{request=validateJob(args[0]);}catch(err){return fail(err.message);}
   const current=++generation;
   try{job=launch(request);const result=await job.promise;
    if(current!==generation||!authorized(e,getWindow()))return fail('Operação cancelada.');
    prepared=result.pdf;return ok(result.view);
   }catch(err){return fail(current===generation?String(err.message).slice(0,240):'Operação cancelada.');}
   finally{job=null;}
  },
  async cancel(e,...args){if(!authorized(e,getWindow())||args.length)return fail('Origem ou solicitação inválida.');reset();return ok(null);},
  async save(e,...args){
   if(!authorized(e,getWindow())||args.length||job||saving||!prepared)return fail('Não há edição preparada.');
   const current=generation,bytes=prepared;saving=true;
   try{const r=await dialog.showSaveDialog(getWindow(),{title:'Salvar cópia editada (laboratório)',defaultPath:'MarcialReader_laboratorio_editado.pdf',filters:[{name:'PDF',extensions:['pdf']}]});
    if(r.canceled)return ok({canceled:true});
    if(current!==generation||!authorized(e,getWindow()))return fail('Salvamento cancelado.');
    verifyAssets();publishCopy(r.filePath,bytes);return ok({canceled:false,name:path.basename(r.filePath)});
   }catch(err){return fail(err.code==='EEXIST'?'Escolha outro nome; arquivo existente preservado.':String(err.message).slice(0,240));}
   finally{saving=false;}
  }
 };
}
module.exports={validateJob,validateResult,createEditorLab,publishCopy,verifyFixture,validateImages,verifyAssets};
