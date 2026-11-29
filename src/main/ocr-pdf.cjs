'use strict';
// Only this known document: original PDF and image stream offsets are fixed by hash.
// No arbitrary PDF parsing or paths from the renderer.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {authorized}=require('./preferences-ipc.cjs');
const {publishCopy}=require('./editor-lab.cjs');
const {accuracy,execute,inspect,windowsEngine}=require('./ocr-lab.cjs');
const textFixtures=require('./ocr-fixtures.cjs'), M=require('./ocr-pdf-fixture.cjs');
const SOURCE=path.resolve(__dirname,'../../resources/fixtures/ocr/digitalizado_demo.pdf');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const ok=value=>({ok:true,value}),fail=error=>({ok:false,error});
const header='level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext';
const message=e=>e instanceof Error?e.message.slice(0,240):'Falha no OCR PDF.';
const fmt=n=>String(Number(n.toFixed(5)));
function source(){
 if(!fs.lstatSync(SOURCE).isFile()||fs.statSync(SOURCE).size>512*1024)throw Error('PDF de demonstração inválido.');
 const bytes=fs.readFileSync(SOURCE);
 if(hash(bytes)!==M.sha256)throw Error('PDF de demonstração alterado.');
 const images=M.pages.map(p=>{
  const jpg=bytes.subarray(p.offset,p.offset+p.length);
  if(jpg.length!==p.length||hash(jpg)!==p.sha256)throw Error('Imagem da página divergente.');
  return jpg;
 });
 return {bytes,images};
}
function job(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).sort().join(',')!=='language,version'||raw.version!==1||!['auto','por','eng','por+eng'].includes(raw.language))throw Error('Solicitação OCR PDF inválida.');
 return raw.language;
}
function ansi(text){
 if(typeof text!=='string'||!text||text.length>128||/[^\x21-\x7e\u00a1-\u00ff]/u.test(text))throw Error('Caractere não suportado na camada de texto deste laboratório.');
 return Buffer.from(text,'latin1').toString('hex');
}
function parseTsv(raw){
 if(typeof raw!=='string'||Buffer.byteLength(raw)>65536)throw Error('Saída OCR inválida.');
 const rows=raw.replace(/\r\n/g,'\n').trimEnd().split('\n');
 if(rows.shift()!==header||rows.length>1000)throw Error('Formato TSV inválido.');
 const words=[];
 for(const line of rows){
  if(!line)continue;
  const c=line.split('\t');if(c.length!==12)throw Error('Colunas TSV inválidas.');
  if(!/^\d+$/.test(c[0])||!['1','2','3','4','5'].includes(c[0])||c[1]!=='1')throw Error('Página TSV inválida.');
  if(c[0]!=='5')continue;
  if(!c.slice(2,10).every(x=>/^\d+$/.test(x)))throw Error('Geometria OCR inválida.');
  const [block,paragraph,row,index,x,y,w,h]=c.slice(2,10).map(Number),conf=Number(c[10]),text=c[11].normalize('NFC');
  if(![block,paragraph,row,index,x,y,w,h].every(Number.isSafeInteger)||block<1||paragraph<1||row<1||index<1||w<1||h<1||x+w>M.width||y+h>M.height||!c[10]||!Number.isFinite(conf)||conf<0||conf>100)throw Error('Coordenadas ou confiança inválidas.');
  ansi(text);words.push({line:block+':'+paragraph+':'+row,index,x,y,w,h,text,conf});
 }
 if(!words.length||words.length>150)throw Error('Nenhuma palavra válida ou limite excedido.');
 // All text positions must be unique; preserve OCR reading order.
 const ids=new Set(words.map(w=>w.line+':'+w.index));
 if(ids.size!==words.length)throw Error('Palavras TSV repetidas.');
 return words;
}
function plain(words){return words.map((w,i)=>(i?(w.line===words[i-1].line?' ':'\n'):'')+w.text).join('');}
function layer(words){
 const sx=M.pageWidth/M.width,sy=M.pageHeight/M.height,lines=new Map();
 for(const w of words){let row=lines.get(w.line);if(!row)lines.set(w.line,row=[]);row.push(w);}
 const out=[];
 for(const row of lines.values()){
  const top=Math.min(...row.map(w=>w.y)),bottom=Math.max(...row.map(w=>w.y+w.h));
  const size=(bottom-top)*sy/0.9;
  // Courier's fixed 600/1000 advance permits scaling a word to its detected width.
  const baseline=M.pageHeight-bottom*sy+size*.18;
  for(const w of row){
   const factor=w.w*sx/(w.text.length*.6*size);
   out.push(`BT /FOCR ${fmt(size)} Tf 3 Tr ${fmt(factor)} 0 0 1 ${fmt(w.x*sx)} ${fmt(baseline)} Tm <${ansi(w.text)}> Tj ET\n`);
  }
 }
 return out.join('');
}
function searchablePdf(original,allWords){
 const actual=source().bytes;
 if(!Buffer.isBuffer(original)||!original.equals(actual)||!Array.isArray(allWords)||allWords.length!==2||allWords.some(w=>!Array.isArray(w)||!w.length))throw Error('PDF ou camada incompatível.');
 // Incremental update: retains every byte of the original and all image XObjects.
 const objects=new Map([[9,'<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>']]);
 for(let i=0;i<2;i++){
  const p=M.pages[i],n=10+i,body=layer(allWords[i]);
  objects.set(p.page,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${M.pageWidth} ${M.pageHeight}] /Resources << /XObject << /Im ${p.image} 0 R >> /Font << /FOCR 9 0 R >> >> /Contents [${p.content} 0 R ${n} 0 R] >>`);
  objects.set(n,`<< /Length ${Buffer.byteLength(body,'ascii')} >>\nstream\n${body}endstream`);
 }
 let size=actual.length;const parts=[actual],offsets=[];
 const add=s=>{const b=Buffer.from(s,'ascii');parts.push(b);size+=b.length;};
 for(const [id,obj] of [...objects].sort((a,b)=>a[0]-b[0])){offsets.push([id,size]);add(`${id} 0 obj\n${obj}\nendobj\n`);}
 const xref=size;add('xref\n');for(const [id,offset] of offsets)add(`${id} 1\n${String(offset).padStart(10,'0')} 00000 n \n`);
 add(`trailer\n<< /Size 12 /Root 1 0 R /Prev ${M.xref} >>\nstartxref\n${xref}\n%%EOF\n`);
 return Buffer.concat(parts);
}
function createOcrPdfLab({getWindow,dialog,engine=windowsEngine,exec=execute}){
 let active=null,prepared=null,generation=0,saving=false;
 function reset(){generation++;prepared=null;active?.abort();}
 const auth=(e,args,n)=>authorized(e,getWindow())&&args.length===n;
 return {
  reset,
  preview(e,...args){
   if(!auth(e,args,0))return fail('Origem ou solicitação inválida.');
   try{const s=source();return ok({pages:s.images.map((b,i)=>({page:i+1,language:M.pages[i].id,image:'data:image/jpeg;base64,'+b.toString('base64')}))});}catch(e){return fail(message(e));}
  },
  async run(e,...args){
   if(!auth(e,args,1))return fail('Origem ou solicitação inválida.');
   if(active||saving)return fail('Aguarde a operação atual.');
   let mode;try{mode=job(args[0]);}catch(e){return fail(message(e));}
   prepared=null;const token=++generation,ctrl=new AbortController();active=ctrl;
   try{
    const s=source(),runtime=engine(),info=await inspect(runtime,ctrl.signal,exec);
    const results=[],all=[];
    for(let i=0;i<2;i++){
     const language=mode==='auto'?M.pages[i].id:mode;
     if(!language.split('+').every(l=>info.languages.includes(l)))throw Error('Idioma OCR não instalado.');
     if(ctrl.signal.aborted)throw Error('Operação cancelada.');
     const t=performance.now();
     const raw=await exec(runtime,['stdin','stdout','--tessdata-dir',runtime.data,'-l',language,'--oem','1','--psm','6','--dpi','300','tsv'],s.images[i],ctrl.signal);
     if(ctrl.signal.aborted)throw Error('Operação cancelada.');
     const words=parseTsv(raw),text=plain(words);all.push(words);
     results.push({page:i+1,language,text,accuracy:accuracy(text,textFixtures[M.pages[i].id].reference),wordCount:words.length,elapsedMs:Math.round(performance.now()-t)});
    }
    const bytes=searchablePdf(s.bytes,all);
    if(ctrl.signal.aborted||token!==generation||!authorized(e,getWindow()))throw Error('Operação cancelada.');
    prepared={bytes,token};
    return ok({pages:results,bytes:bytes.length,originalPreserved:true});
   }catch(e){return fail(message(e));}finally{if(active===ctrl)active=null;}
  },
  cancel(e,...args){if(!auth(e,args,0))return fail('Origem ou solicitação inválida.');reset();return ok(null);},
  async save(e,...args){
   if(!auth(e,args,0)||!prepared||active||saving)return fail('Prepare uma cópia pesquisável primeiro.');
   saving=true;const item=prepared;
   try{
    const choice=await dialog.showSaveDialog(getWindow(),{title:'Salvar PDF pesquisável como',defaultPath:'MarcialReader_OCR_pesquisavel.pdf',filters:[{name:'PDF',extensions:['pdf']}]});
    if(choice.canceled)return ok({canceled:true});
    if(!authorized(e,getWindow())||prepared!==item||generation!==item.token)throw Error('Operação cancelada.');
    source();publishCopy(choice.filePath,item.bytes);
    return ok({canceled:false,name:path.basename(choice.filePath)});
   }catch(e){return fail(message(e));}finally{saving=false;}
  }
 };
}
module.exports={source,job,parseTsv,plain,layer,searchablePdf,createOcrPdfLab};
