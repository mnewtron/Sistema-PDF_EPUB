'use strict';
const fs=require('node:fs'),path=require('node:path');
const {zip,writeNew}=require('./notebook.cjs');
const {validateArchive}=require('./epub-archive.cjs');
const {authorized}=require('./preferences-ipc.cjs');
const fixture=path.join(__dirname,'../../resources/fixtures/editor_lab_epub.epub');
const INITIAL={title:'Caderno de demonstração',author:'MarcialReader',publisher:'Leitura Marcial',language:'pt-BR',description:'Livro de teste do editor EPUB.',chapters:[{title:'Introdução',body:'Este é o primeiro capítulo de demonstração.\n\nO texto pode ser editado sem alterar o livro original.'},{title:'Estudo',body:'Organize suas ideias e faça anotações.\n\nEste é o segundo capítulo.'},{title:'Conclusão',body:'Revise o conteúdo e preserve suas fontes.\n\nFim da demonstração.'}]};
const isObj=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===keys.split(',').sort().join(',');
function clean(v,max,multi=false,required=false){
 if(typeof v!=='string'||v.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\ud800-\udfff\ufffe\uffff]/u.test(v)||(!multi&&/[\r\n\t]/.test(v)))throw Error('Texto inválido ou acima do limite.');
 const normalized=v.replace(/\r\n|\r/g,'\n').trim();
 const s=multi?normalized:normalized.replace(/\s+/gu,' ');
 if(required&&!s)throw Error('Preencha título, autor e conteúdo dos capítulos.');
 return s;
}
function validatePlan(p){
 if(!isObj(p,'title,author,publisher,language,description,chapters')||!['pt-BR','pt','en','es','fr','it','de'].includes(p.language)||!Array.isArray(p.chapters)||p.chapters.length!==3)throw Error('Plano EPUB inválido.');
 return {title:clean(p.title,150,false,true),author:clean(p.author,150,false,true),publisher:clean(p.publisher,150),language:p.language,description:clean(p.description,1000,true),chapters:p.chapters.map(c=>{if(!isObj(c,'title,body'))throw Error('Capítulo inválido.');return {title:clean(c.title,120,false,true),body:clean(c.body,8000,true,true)};})};
}
const esc=v=>v.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
const xml='<?xml version="1.0" encoding="UTF-8"?>';
const uid='urn:uuid:fa505010-2026-4028-8000-000000000001';
function epubBytes(p){
 const book=validatePlan(p),entries=[['mimetype','application/epub+zip'],['META-INF/container.xml',xml+'<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="EPUB/package.opf" media-type="application/oebps-package+xml"/></rootfiles></container>']];
 const names=book.chapters.map((_,i)=>'chapter'+(i+1)+'.xhtml');
 const manifest=names.map((n,i)=>'<item id="c'+i+'" href="'+n+'" media-type="application/xhtml+xml"/>').join('');
 const spine=names.map((_,i)=>'<itemref idref="c'+i+'"/>').join('');
 entries.push(['EPUB/package.opf',xml+'<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book-id" xml:lang="'+book.language+'"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="book-id">'+uid+'</dc:identifier><dc:title>'+esc(book.title)+'</dc:title><dc:creator>'+esc(book.author)+'</dc:creator><dc:language>'+book.language+'</dc:language><dc:publisher>'+esc(book.publisher)+'</dc:publisher><dc:description>'+esc(book.description)+'</dc:description><meta property="dcterms:modified">2026-11-28T00:00:00Z</meta></metadata><manifest><item id="nav" href="nav.xhtml" properties="nav" media-type="application/xhtml+xml"/>'+manifest+'</manifest><spine>'+spine+'</spine></package>']);
 const html=(title,body)=>xml+'<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="'+book.language+'" lang="'+book.language+'"><head><title>'+esc(title)+'</title></head><body>'+body+'</body></html>';
 entries.push(['EPUB/nav.xhtml',html('Sumário','<nav epub:type="toc" id="toc"><h1>Sumário</h1><ol>'+book.chapters.map((c,i)=>'<li><a href="'+names[i]+'">'+esc(c.title)+'</a></li>').join('')+'</ol></nav>')]);
 book.chapters.forEach((c,i)=>entries.push(['EPUB/'+names[i],html(c.title,'<h1>'+esc(c.title)+'</h1>'+c.body.split(/\n{2,}/).map(p=>'<p>'+esc(p).replace(/\n/g,'<br/>')+'</p>').join(''))]));
 return zip(entries);
}
function verifyOriginal(){
 const original=epubBytes(INITIAL);
 if(!fs.lstatSync(fixture).isFile()||!fs.readFileSync(fixture).equals(original))throw Error('EPUB de demonstração alterado.');
 return original;
}
async function prepare(raw){
 const original=verifyOriginal(),plan=validatePlan(raw),bytes=epubBytes(plan);
 await validateArchive(bytes);
 if(!verifyOriginal().equals(original))throw Error('Original alterado durante edição.');
 return {plan,bytes,edited:!bytes.equals(original)};
}
function createEpubEditor({dialog,getWindow}){
 let prepared=null,generation=0,busy=false;
 const reset=()=>{prepared=null;generation++;};
 const ok=value=>({ok:true,value}),fail=error=>({ok:false,error});
 return {reset,
  async prepare(e,...args){
   if(!authorized(e,getWindow())||args.length!==1||busy)return fail('Origem ou solicitação inválida.');
   busy=true;const current=++generation;
   try{const r=await prepare(args[0]===null?INITIAL:args[0]);if(current!==generation||!authorized(e,getWindow()))return fail('Operação cancelada.');
    prepared=r.edited?r.bytes:null;return ok({plan:r.plan,bytes:new Uint8Array(r.bytes),edited:r.edited});
   }catch(err){return fail(String(err.message).slice(0,240));}finally{busy=false;}
  },
  cancel(e,...args){if(!authorized(e,getWindow())||args.length)return fail('Origem inválida.');reset();return ok(null);},
  async save(e,...args){
   if(!authorized(e,getWindow())||args.length||busy||!prepared)return fail('Não há edição preparada.');
   const current=generation,bytes=prepared;busy=true;
   try{const r=await dialog.showSaveDialog(getWindow(),{title:'Salvar cópia EPUB',defaultPath:'MarcialReader_livro_editado.epub',filters:[{name:'EPUB',extensions:['epub']}]});
    if(r.canceled)return ok({canceled:true});
    if(current!==generation||!authorized(e,getWindow()))return fail('Salvamento cancelado.');
    verifyOriginal();await writeNew(r.filePath,bytes,'epub');return ok({canceled:false,name:path.basename(r.filePath)});
   }catch(err){return fail(err.code==='EEXIST'?'Já existe um arquivo com esse nome.':'Não foi possível salvar a cópia EPUB.');}finally{busy=false;}
  }
 };
}
function createCompareExport({dialog,getWindow}){
 let busy=false;
 return async(e,...args)=>{
  if(!authorized(e,getWindow())||busy||args.length!==1||typeof args[0]!=='string'||Buffer.byteLength(args[0],'utf8')>512*1024||!args[0].startsWith('MarcialReader — Comparação PDF\n'))return {ok:false,error:'Relatório inválido ou muito grande.'};
  busy=true;
  try{const r=await dialog.showSaveDialog(getWindow(),{title:'Exportar comparação PDF',defaultPath:'MarcialReader_Comparacao.txt',filters:[{name:'Texto UTF-8',extensions:['txt']}]});
   if(r.canceled)return {ok:true,value:{canceled:true}};
   if(!authorized(e,getWindow()))return {ok:false,error:'Exportação cancelada.'};
   await writeNew(r.filePath,Buffer.from('\ufeff'+args[0]),'txt');return {ok:true,value:{canceled:false,name:path.basename(r.filePath)}};
  }catch(err){return {ok:false,error:err.code==='EEXIST'?'Já existe um arquivo com esse nome.':'Não foi possível exportar.'};}finally{busy=false;}
 };
}
module.exports={INITIAL,validatePlan,epubBytes,verifyOriginal,prepare,createEpubEditor,createCompareExport};
