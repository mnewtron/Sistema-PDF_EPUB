'use strict';
// F5-04: incremental PDF updates on one deterministic, verified synthetic PDF.
// No arbitrary file input, no native engine, no auto-open links/attachments.
const fs=require('node:fs'),path=require('node:path');
const {authorized}=require('./preferences-ipc.cjs');
const {publishCopy}=require('./editor-lab.cjs');
const INITIAL=Object.freeze({title:'Documento de demonstração',author:'MarcialReader',subject:'Laboratório de estrutura',keywords:'',header:'',footer:'',watermark:'',numbering:false,from:1,to:3,links:[],bookmarks:[],attachment:''});
const fixture=path.join(__dirname,'../../resources/fixtures/editor_lab_structure.pdf');
const alphabet='€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
const codes=[128,130,131,132,133,134,135,136,137,138,139,140,142,145,146,147,148,149,150,151,152,153,154,155,156,158,159];
function winAnsi(s){
 const chars=[...s].map(c=>{const n=c.codePointAt(0);if((n>=32&&n<=126)||(n>=160&&n<=255))return n;const i=alphabet.indexOf(c);if(i>=0)return codes[i];throw Error('Use caracteres ocidentais imprimíveis (incluindo acentos portugueses).');});
 return '<'+Buffer.from(chars).toString('hex')+'>';
}
function unicode(s){const b=Buffer.from(s,'utf16le');b.swap16();return '<feff'+b.toString('hex')+'>';}
function strict(obj,keys){return obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).sort().join(',')===keys.split(',').sort().join(',');}
const page=n=>Number.isSafeInteger(n)&&n>=1&&n<=3;
function line(v,max,visual=false){
 if(typeof v!=='string'||v.length>max||/[\p{C}\p{Zl}\p{Zp}]/u.test(v))throw Error('Texto inválido ou muito longo.');
 if(visual)winAnsi(v);return v.trim();
}
function validatePlan(p){
 if(!strict(p,'title,author,subject,keywords,header,footer,watermark,numbering,from,to,links,bookmarks,attachment'))throw Error('Plano de estrutura inválido.');
 const title=line(p.title,100),author=line(p.author,100),subject=line(p.subject,160),keywords=line(p.keywords,160);
 const header=line(p.header,48,true),footer=line(p.footer,48,true),watermark=line(p.watermark,24,true);
 if(typeof p.numbering!=='boolean'||!page(p.from)||!page(p.to)||p.from>p.to)throw Error('Intervalo inválido: páginas 1 a 3.');
 if(!Array.isArray(p.links)||p.links.length>3)throw Error('Até três links, um por página.');
 const links=p.links.map(l=>{
  if(!strict(l,'page,label,kind,targetPage,url')||!page(l.page)||!['internal','external'].includes(l.kind))throw Error('Link inválido.');
  const label=line(l.label,48,true);if(!label)throw Error('Informe o texto do link.');
  if(l.kind==='internal'){
   if(!page(l.targetPage)||l.url!=='')throw Error('Destino interno inválido.');
   return {page:l.page,label,kind:'internal',targetPage:l.targetPage,url:''};
  }
  if(l.targetPage!==1||typeof l.url!=='string'||l.url.length>400||/[^\x21-\x7e]/.test(l.url)||!/^https:\/\//i.test(l.url))throw Error('Use apenas URL HTTPS válida, sem espaços.');
  let u;try{u=new URL(l.url);}catch{throw Error('URL HTTPS inválida.');}
  if(u.protocol!=='https:'||u.username||u.password||!u.hostname||u.href.length>600)throw Error('URL HTTPS inválida.');
  return {page:l.page,label,kind:'external',targetPage:1,url:u.href};
 });
 if(new Set(links.map(l=>l.page)).size!==links.length)throw Error('Use apenas um link por página.');
 if(!Array.isArray(p.bookmarks)||p.bookmarks.length>6)throw Error('Até seis marcadores.');
 const bookmarks=p.bookmarks.map(b=>{if(!strict(b,'title,page')||!page(b.page))throw Error('Marcador inválido.');const title=line(b.title,100);if(!title)throw Error('Informe o nome do marcador.');return {title,page:b.page};});
 if(typeof p.attachment!=='string'||p.attachment.length>2000||Buffer.byteLength(p.attachment,'utf8')>4096||/[\p{C}]/u.test(p.attachment.replace(/\r\n|\n|\r/g,'')))throw Error('Anexo de texto inválido (até 2.000 caracteres e 4 KiB).');
 const attachment=p.attachment.replace(/\r\n|\r/g,'\n');
 return {title,author,subject,keywords,header,footer,watermark,numbering:p.numbering,from:p.from,to:p.to,links,bookmarks,attachment};
}
const txt=(size,x,y,s,color='0 0 0')=>`BT ${color} rg /F1 ${Number(size.toFixed(3))} Tf 1 0 0 1 ${x} ${y} Tm ${winAnsi(s)} Tj ET\n`;
const stream=(data,extra='')=>{const b=Buffer.isBuffer(data)?data:Buffer.from(data,'ascii');return Buffer.concat([Buffer.from(`<< /Length ${b.length} ${extra} >>\nstream\n`),b,Buffer.from('\nendstream')]);};
const ref=n=>`${n} 0 R`;
const info=p=>`<< /Title ${unicode(p.title)} /Author ${unicode(p.author)} /Subject ${unicode(p.subject)} /Keywords ${unicode(p.keywords)} /Creator ${unicode('MarcialReader')} >>`;
const pageObj=(n,supplement,annotation)=>`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${supplement?'['+ref(n+6)+' '+ref(supplement)+']':ref(n+6)}${annotation?' /Annots ['+ref(annotation)+']':''} >>`;
const baseObjects=()=>{
 const o=new Map([[1,'<< /Type /Catalog /Pages 2 0 R >>'],[2,'<< /Type /Pages /Count 3 /Kids [4 0 R 5 0 R 6 0 R] >>'],[3,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'],[10,info(INITIAL)]]);
 for(let n=1;n<=3;n++){
  o.set(n+3,pageObj(n));
  o.set(n+6,stream(txt(22,48,738,'MarcialReader - Página '+n,'0.05 0.31 0.57')+txt(14,48,690,'Conteúdo original de demonstração.')+txt(12,48,662,'Este texto permanece selecionável e intacto.')+txt(12,48,634,'Documento sintético para validar recursos de PDF.')));
 }
 return o;
};
function serialize(objects,source=null,previous=null){
 const parts=[source??Buffer.from('%PDF-1.7\n%\xe2\xe3\xcf\xd3\n','latin1')];let length=parts[0].length;
 const add=b=>{b=Buffer.isBuffer(b)?b:Buffer.from(b,'ascii');parts.push(b);length+=b.length;};
 const offsets=[];
 for(const [id,obj] of [...objects].sort((a,b)=>a[0]-b[0])){offsets.push([id,length]);add(`${id} 0 obj\n`);add(obj);add('\nendobj\n');}
 const xref=length;add('xref\n');if(!source)add('0 1\n0000000000 65535 f \n');
 for(const [id,offset] of offsets)add(`${id} 1\n${String(offset).padStart(10,'0')} 00000 n \n`);
 add(`trailer\n<< /Size ${Math.max(10,...objects.keys())+1} /Root 1 0 R /Info 10 0 R${source?' /Prev '+previous:''} >>\nstartxref\n${xref}\n%%EOF\n`);
 return Buffer.concat(parts);
}
function originalPdf(){return serialize(baseObjects());}
function verifyOriginal(){
 const expected=originalPdf();
 if(!fs.lstatSync(fixture).isFile()||!fs.readFileSync(fixture).equals(expected))throw Error('Documento de demonstração alterado.');
 return expected;
}
function preparePdf(raw,source=verifyOriginal()){
 const p=validatePlan(raw);
 if(!source.equals(originalPdf()))throw Error('Documento sintético divergente.');
 const initial=validatePlan(INITIAL);
 if(JSON.stringify(p)===JSON.stringify(initial))return {bytes:source,edited:false,plan:p};
 const o=new Map();let next=11;const alloc=value=>{const id=next++;o.set(id,value);return id;};
 o.set(10,info(p));
 let outline='',names='';
 if(p.bookmarks.length){
  const root=alloc(''),ids=p.bookmarks.map(()=>alloc(''));
  o.set(root,`<< /Type /Outlines /First ${ref(ids[0])} /Last ${ref(ids.at(-1))} /Count ${ids.length} >>`);
  p.bookmarks.forEach((b,i)=>o.set(ids[i],`<< /Title ${unicode(b.title)} /Parent ${ref(root)} /Dest [${ref(b.page+3)} /Fit]${i?' /Prev '+ref(ids[i-1]):''}${i+1<ids.length?' /Next '+ref(ids[i+1]):''} >>`));
  outline=' /Outlines '+ref(root);
 }
 if(p.attachment.trim()){
  const data=Buffer.from(p.attachment,'utf8');
  const embedded=alloc(stream(data,`/Type /EmbeddedFile /Subtype /text#2Fplain /Params << /Size ${data.length} >>`));
  const spec=alloc(`<< /Type /Filespec /F (nota-estudo.txt) /UF ${unicode('nota-estudo.txt')} /Desc ${unicode('Nota de estudo em texto simples')} /EF << /F ${ref(embedded)} /UF ${ref(embedded)} >> >>`);
  names=` /Names << /EmbeddedFiles << /Names [(nota-estudo.txt) ${ref(spec)}] >> >>`;
 }
 o.set(1,`<< /Type /Catalog /Pages 2 0 R${outline}${names} >>`);
 for(let n=1;n<=3;n++){
  let content='',ann=0;
  if(n>=p.from&&n<=p.to){
   if(p.header)content+=txt(Math.min(12,480/p.header.length),48,802,p.header,'0.1 0.25 0.45');
   if(p.footer)content+=txt(Math.min(10,420/p.footer.length),48,34,p.footer,'0.2 0.2 0.2');
   if(p.numbering)content+=txt(10,490,34,`Página ${n} / 3`,'0.2 0.2 0.2');
   if(p.watermark)content+=txt(Math.min(27,460/p.watermark.length),66,415,p.watermark,'0.76 0.76 0.76');
  }
  const link=p.links.find(l=>l.page===n);
  if(link){
   content+=txt(Math.min(12,326/link.label.length),48,250,link.label,'0 0.25 0.65')+'0 0.25 0.65 RG 48 247 m 380 247 l S\n';
   ann=alloc(`<< /Type /Annot /Subtype /Link /Rect [48 242 380 267] /Border [0 0 0] ${link.kind==='internal'?'/Dest ['+ref(link.targetPage+3)+' /Fit]':'/A << /S /URI /URI '+winAnsi(link.url)+' >>'} >>`);
  }
  if(content||ann){const supplement=content?alloc(stream(content)):0;o.set(n+3,pageObj(n,supplement,ann));}
 }
 const prev=Number(source.toString('latin1').match(/startxref\n(\d+)\n%%EOF\n$/)[1]);
 const bytes=serialize(o,source,prev);
 return {bytes,edited:true,plan:p};
}
function createStructureLab({dialog,getWindow}){
 let prepared=null,generation=0,saving=false;
 const reset=()=>{generation++;prepared=null;};
 const fail=error=>({ok:false,error}),ok=value=>({ok:true,value});
 return {reset,
  prepare(e,...args){
   if(!authorized(e,getWindow())||args.length!==1||saving)return fail('Origem ou operação inválida.');
   try{const result=preparePdf(args[0]);prepared=result.edited?result.bytes:null;generation++;return ok({bytes:new Uint8Array(result.bytes),edited:result.edited,plan:result.plan});}
   catch(err){return fail(String(err.message).slice(0,240));}
  },
  cancel(e,...args){if(!authorized(e,getWindow())||args.length)return fail('Origem inválida.');reset();return ok(null);},
  async save(e,...args){
   if(!authorized(e,getWindow())||args.length||saving||!prepared)return fail('Não há edição preparada.');
   const current=generation,bytes=prepared;saving=true;
   try{const r=await dialog.showSaveDialog(getWindow(),{title:'Salvar PDF de estrutura',defaultPath:'MarcialReader_estrutura_editada.pdf',filters:[{name:'PDF',extensions:['pdf']}]});
    if(r.canceled)return ok({canceled:true});
    if(current!==generation||!authorized(e,getWindow()))return fail('Salvamento cancelado.');
    verifyOriginal();publishCopy(r.filePath,bytes);return ok({canceled:false,name:path.basename(r.filePath)});
   }catch(err){return fail(err.code==='EEXIST'?'Escolha outro nome; original preservado.':String(err.message).slice(0,240));}finally{saving=false;}
  }
 };
}
module.exports={INITIAL,validatePlan,originalPdf,verifyOriginal,preparePdf,createStructureLab};
