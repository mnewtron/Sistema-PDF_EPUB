'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {authorized}=require('./preferences-ipc.cjs');
const COLORS={yellow:'Amarelo',green:'Verde',blue:'Azul',pink:'Rosa',purple:'Roxo',black:'Preto',red:'Vermelho'};
const KINDS={highlight:'Marca-texto',underline:'Sublinhado',strikeout:'Tachado',freehand:'Lápis',arrow:'Seta',rectangle:'Retângulo',ellipse:'Círculo / elipse',note:'Anotação',freetext:'Texto livre',image:'Imagem'};
const FORMATS={txt:'Texto UTF-8',md:'Markdown',docx:'Documento Word',pdf:'PDF'};
const MAX_ROWS=2000;
const location=r=>r.format==='epub'?'seção '+r.page:'página '+r.page;
const normalize=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const fail=error=>({ok:false,error});
function checkedFilter(v){
 if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>!['documentId','color','type','tag','query','sourceFormat','commented','order'].includes(k))||!['documentId','color','type','tag','query'].every(k=>Object.hasOwn(v,k)&&typeof v[k]==='string'))throw Error('Filtro inválido.');
 if(v.documentId&&!/^[a-f0-9-]{36}$/.test(v.documentId)||v.color&&!Object.hasOwn(COLORS,v.color)||v.type&&!Object.hasOwn(KINDS,v.type)||v.tag.length>120||v.query.length>300)throw Error('Filtro inválido.');
 if(Object.hasOwn(v,'sourceFormat')&&!['','pdf','epub'].includes(v.sourceFormat)||Object.hasOwn(v,'commented')&&typeof v.commented!=='boolean'||Object.hasOwn(v,'order')&&!['source','page-asc','page-desc'].includes(v.order))throw Error('Filtro inválido.');
 return v;
}
function filterRows(rows,v){
 const f=checkedFilter(v),q=normalize(f.query.trim());
 const selected=rows.filter(r=>(!f.sourceFormat||(r.format==='epub'?'epub':'pdf')===f.sourceFormat)&&(!f.commented||!!r.note.trim())&&(!f.documentId||r.documentId===f.documentId)&&(!f.color||r.color===f.color)&&(!f.type||r.type===f.type)&&(!f.tag||normalize(r.tag)===normalize(f.tag))&&(!q||normalize([r.title,r.quote,r.note,r.tag,KINDS[r.type],COLORS[r.color]].join(' ')).includes(q)));
 if(f.order==='page-asc'||f.order==='page-desc')selected.sort((a,b)=>(f.order==='page-asc'?1:-1)*(a.page-b.page)||a.title.localeCompare(b.title,'pt-BR')||a.documentId.localeCompare(b.documentId)||a.id.localeCompare(b.id));
 return selected;
}
function lines(rows){
 return ['MarcialReader — Caderno de Estudos','Marcações exportadas: '+rows.length,'',...rows.flatMap((r,i)=>[
   (i+1)+'. '+r.title+' — '+location(r),
   KINDS[r.type]+' · '+COLORS[r.color]+(r.tag?' · Etiqueta: '+r.tag:''),
   ...(r.quote?['Trecho: '+r.quote]:[]),...(r.note?['Comentário: '+r.note]:[]),''
 ])];
}
function mdEscape(s){return s.replace(/[\\`*_{}\[\]()<>#+.!|>~-]/g,'\\$&');}
function markdown(rows){return '# MarcialReader — Caderno de Estudos\n\nMarcações exportadas: '+rows.length+'\n\n'+rows.map((r,i)=>'## '+(i+1)+'. '+mdEscape(r.title)+' — '+location(r)+'\n\n'+mdEscape(KINDS[r.type]+' · '+COLORS[r.color]+(r.tag?' · Etiqueta: '+r.tag:''))+'\n\n'+(r.quote?'**Trecho:** '+mdEscape(r.quote).replace(/\r?\n/g,'\n\n')+'\n\n':'')+(r.note?'**Comentário:** '+mdEscape(r.note).replace(/\r?\n/g,'\n\n')+'\n\n':'')).join('');}
function xml(s){return s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');}
// Small standards-based, uncompressed ZIP for a minimal, macro-free DOCX.
function crc32(b){let c=0xffffffff;for(const v of b){c^=v;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function zip(entries){
 const chunks=[],central=[];let offset=0;
 for(const [name,value] of entries){const n=Buffer.from(name),b=Buffer.from(value),crc=crc32(b),h=Buffer.alloc(30),c=Buffer.alloc(46);
  h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt16LE(0x800,6);h.writeUInt16LE(33,12);h.writeUInt32LE(crc,14);h.writeUInt32LE(b.length,18);h.writeUInt32LE(b.length,22);h.writeUInt16LE(n.length,26);
  c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(0x800,8);c.writeUInt16LE(33,14);c.writeUInt32LE(crc,16);c.writeUInt32LE(b.length,20);c.writeUInt32LE(b.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(offset,42);
  chunks.push(h,n,b);central.push(c,n);offset+=h.length+n.length+b.length;
 }
 const tail=Buffer.alloc(22),size=central.reduce((a,b)=>a+b.length,0);tail.writeUInt32LE(0x06054b50);tail.writeUInt16LE(entries.length,8);tail.writeUInt16LE(entries.length,10);tail.writeUInt32LE(size,12);tail.writeUInt32LE(offset,16);
 return Buffer.concat([...chunks,...central,tail]);
}
function docx(rows){
 const paragraphs=lines(rows).flatMap(s=>s.split(/\r?\n/)).map((s,i)=>'<w:p><w:r><w:rPr>'+ (i===0?'<w:b/><w:sz w:val="32"/>':'<w:sz w:val="22"/>')+'</w:rPr><w:t xml:space="preserve">'+xml(s)+'</w:t></w:r></w:p>').join('');
 return zip([
 ['[Content_Types].xml','<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'],
 ['_rels/.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
 ['word/document.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+paragraphs+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>']
 ]);
}
function printHtml(rows){return '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><title>Caderno de Estudos</title><style>@page{size:A4;margin:18mm}body{font:11pt Arial,sans-serif;color:#17243b;line-height:1.45}h1{font-size:20pt;color:#1256a0;margin:0}h2{font-size:12pt;break-after:avoid;margin:18px 0 4px}p{white-space:pre-wrap;overflow-wrap:anywhere;margin:5px 0}.meta{color:#475569;font-size:10pt}hr{border:0;border-top:1px solid #ccd8e5}</style><h1>MarcialReader — Caderno de Estudos</h1><p class="meta">Marcações exportadas: '+rows.length+'</p><hr>'+rows.map((r,i)=>'<h2>'+xml((i+1)+'. '+r.title+' — '+location(r))+'</h2><p class="meta">'+xml(KINDS[r.type]+' · '+COLORS[r.color]+(r.tag?' · Etiqueta: '+r.tag:''))+'</p>'+(r.quote?'<p><b>Trecho:</b> '+xml(r.quote)+'</p>':'')+(r.note?'<p><b>Comentário:</b> '+xml(r.note)+'</p>':'')).join('');}
async function writeNew(filename,bytes,ext,beforePublish){
 if(typeof filename!=='string'||!path.isAbsolute(filename)||path.extname(filename).toLowerCase()!=='.'+ext)throw Error('Extensão inválida.');
 // Stage in the same directory, sync, then publish by exclusive hard link.
 // No overwrite or visible partial final file; fail closed if filesystem lacks hard links.
 const temporary=path.join(path.dirname(filename),'.marcialreader-'+randomUUID()+'.tmp');
 const h=await fs.open(temporary,'wx',0o600);
 try{
  try{await h.writeFile(bytes);await h.sync();}finally{await h.close();}
  if(beforePublish)beforePublish();
  await fs.link(temporary,filename);
 }finally{await fs.unlink(temporary).catch(()=>{});}
}
function createNotebookService({dialog,getWindow,store,getOpenDocuments,printPdf}){
 let busy=false;
 function collect(filter){checkedFilter(filter);const rows=store.notebookRows(MAX_ROWS);return {rows:filterRows(rows,filter),all:rows};}
 return {
  list(e,...args){if(!authorized(e,getWindow())||args.length!==1)return fail('Solicitação inválida.');
   try{const open=getOpenDocuments(),{rows,all}=collect(args[0]);const docs=[...new Map(all.map(r=>[r.documentId,{id:r.documentId,title:r.title,lease:open.get(r.documentId)??null}])).values()];
    return {ok:true,value:{rows:rows.map(({anchor,...r})=>({...r,lease:open.get(r.documentId)??null})),documents:docs,tags:[...new Set(all.map(r=>r.tag).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR')),total:all.length}};
   }catch{return fail('Não foi possível consultar o Caderno de Estudos. Limite de 2.000 marcações por consulta.');}
  },
  async export(e,...args){
   if(!authorized(e,getWindow())||args.length!==2||!Object.hasOwn(FORMATS,args[1]))return fail('Solicitação inválida.');
   if(busy)return fail('Uma exportação já está em andamento.');busy=true;
   try{const {rows}=collect(args[0]),format=args[1];if(!rows.length)return fail('Nenhuma marcação corresponde aos filtros.');
    const result=await dialog.showSaveDialog(getWindow(),{title:'Exportar Caderno de Estudos',defaultPath:'MarcialReader_Caderno.'+format,filters:[{name:FORMATS[format],extensions:[format]}]});
    if(result.canceled)return {ok:true,value:{canceled:true,count:0}};
    if(!authorized(e,getWindow()))return fail('Exportação cancelada.');
    const plain=lines(rows).join('\n');if(Buffer.byteLength(plain)>8*1024*1024)return fail('Exportação excede o limite de 8 MiB de texto. Restrinja os filtros.');
    const bytes=format==='txt'?Buffer.from('\ufeff'+plain):format==='md'?Buffer.from(markdown(rows)):format==='docx'?docx(rows):await printPdf(printHtml(rows));
    if(!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>32*1024*1024)throw Error('Limite de exportação.');
    await writeNew(result.filePath,bytes,format);return {ok:true,value:{canceled:false,count:rows.length,name:path.basename(result.filePath)}};
   }catch(err){return fail(err.code==='EEXIST'?'Arquivo já existe. Escolha um nome novo; não sobrescrevemos arquivos.':'Não foi possível exportar o Caderno de Estudos.');}finally{busy=false;}
  }
 };
}
module.exports={createNotebookService,filterRows,checkedFilter,lines,markdown,docx,printHtml,writeNew,zip};
