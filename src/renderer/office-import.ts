import {extractEpub} from './epub-import';
import type {OfficeSource,OfficeSection} from '../shared/contracts';
const M=512*1024,MAX_LINES=4000;
const all=(n:Document|Element,type:string)=>Array.from(n.getElementsByTagNameNS('*',type));
const local=(n:Element)=>n.localName;
function parse(source:string|undefined){
 if(!source||/<!DOCTYPE|<!ENTITY/i.test(source))throw Error('XML Office ausente ou inválido.');
 const d=new DOMParser().parseFromString(source,'application/xml');
 if(all(d,'parsererror').length)throw Error('XML Office inválido.');
 return d;
}
function clean(s:string){return s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff\ufffe\uffff]/gu,'').replace(/\r\n?/g,'\n').trim();}
function validate(sections:OfficeSection[]){
 if(sections.length>200)throw Error('Mais de 200 seções; reduza o documento.');
 let lines=0,bytes=0;
 for(const s of sections){s.title=clean(s.title).slice(0,200)||'Seção';s.lines=s.lines.map(clean);lines+=s.lines.length;bytes+=new TextEncoder().encode(s.title+s.lines.join('\n')).length;if(lines>MAX_LINES||bytes>M||s.lines.some(l=>l.length>32767))throw Error('Conteúdo excede o limite de 512 KiB/4.000 linhas.');}
 if(!sections.some(s=>s.lines.some(l=>l.trim())))throw Error('Nenhum texto extraível neste documento.');
 return sections;
}
function paragraph(el:Element){return all(el,'t').map(t=>t.textContent??'').join('');}
function relationMap(xml:string|undefined){
 const r=new Map<string,string>();
 for(const e of all(parse(xml),'Relationship')){
  if(e.getAttribute('TargetMode')==='External')continue;
  const id=e.getAttribute('Id'),target=e.getAttribute('Target');
  if(id&&target&&!r.has(id))r.set(id,target);
 }
 return r;
}
function resolvePart(root:'xl'|'ppt',target:string|undefined){
 if(!target)throw Error('Referência interna Office ausente.');
 const normalized=target.startsWith('/')?target.slice(1):root+'/'+target;
 const re=root==='xl'?/^xl\/worksheets\/sheet\d+\.xml$/:/^ppt\/slides\/slide\d+\.xml$/;
 if(!re.test(normalized))throw Error('Referência Office não suportada.');
 return normalized;
}
const rid=(e:Element)=>e.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')??e.getAttribute('r:id')??'';
function fromWord(s:OfficeSource){
 const d=parse(s.parts['word/document.xml']),body=all(d,'body')[0];
 if(!body||local(d.documentElement)!=='document')throw Error('Documento Word inválido.');
 if(s.parts['word/settings.xml']&&all(parse(s.parts['word/settings.xml']),'documentProtection').length)throw Error('Documento Word protegido.');
 const lines:string[]=[];
 for(const el of Array.from(body.children)){
  if(local(el)==='p')lines.push(paragraph(el));
  else if(local(el)==='tbl')for(const row of all(el,'tr'))lines.push(Array.from(row.children).filter(e=>local(e)==='tc').map(c=>all(c,'p').map(paragraph).join(' ')).join(' | '));
 }
 return [{title:'Documento Word',lines}];
}
function fromExcel(s:OfficeSource){
 const d=parse(s.parts['xl/workbook.xml']);
 if(local(d.documentElement)!=='workbook'||all(d,'workbookProtection').some(e=>e.attributes.length>0))throw Error('Planilha inválida ou protegida.');
 const shared=s.parts['xl/sharedStrings.xml']?all(parse(s.parts['xl/sharedStrings.xml']),'si').map(paragraph):[];
 const map=relationMap(s.parts['xl/_rels/workbook.xml.rels']);
 return all(d,'sheet').map((sheet,i)=>{
  const doc=parse(s.parts[resolvePart('xl',map.get(rid(sheet)))]);
  if(all(doc,'sheetProtection').some(e=>e.attributes.length>0))throw Error('Planilha protegida.');
  const lines=all(doc,'row').map(row=>Array.from(row.children).filter(c=>local(c)==='c').map(c=>{
   const t=c.getAttribute('t'),v=all(c,'v')[0]?.textContent??'';
   const value=t==='s'&&/^\d+$/.test(v)?shared[Number(v)]??'':t==='inlineStr'?paragraph(c):t==='b'?(v==='1'?'VERDADEIRO':'FALSO'):v;
   // Cached formula result only. Never evaluate original formulas.
   return (c.getAttribute('r')??'')+': '+(value|| (all(c,'f').length?'[fórmula sem valor armazenado]':''));
  }).join(' | '));
  return {title:'Planilha: '+(sheet.getAttribute('name')??String(i+1)),lines};
 });
}
function fromPowerPoint(s:OfficeSource){
 const d=parse(s.parts['ppt/presentation.xml']),map=relationMap(s.parts['ppt/_rels/presentation.xml.rels']);
 if(local(d.documentElement)!=='presentation'||all(d,'modifyVerifier').length)throw Error('Apresentação inválida ou protegida.');
 return all(d,'sldId').map((e,i)=>{
  const slide=parse(s.parts[resolvePart('ppt',map.get(rid(e)))]);
  return {title:'Slide '+(i+1),lines:all(slide,'p').map(paragraph).filter(Boolean)};
 });
}
function fromHtml(s:OfficeSource){
 // Template contents are inert: no script, navigation or resource requests;
 // never attach source nodes to the document or a browsing context.
 const template=document.createElement('template');template.innerHTML=s.parts.html??'';
 const banned='script,style,link,meta,iframe,frame,frameset,object,embed,svg,math,video,audio,source,canvas,template,noscript,form,head,title';
 for(const el of Array.from(template.content.querySelectorAll(banned)))el.remove();
 const blocks=new Set(['P','DIV','SECTION','ARTICLE','MAIN','H1','H2','H3','H4','H5','H6','LI','TR','BLOCKQUOTE','PRE','BR','HR','TABLE','UL','OL']);
 const walker=document.createTreeWalker(template.content,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
 let text='',n:Node|null,steps=0;
 while((n=walker.nextNode())){
  if(++steps>30000)throw Error('HTML com muitos elementos.');
  if(n.nodeType===Node.ELEMENT_NODE){
   const tag=(n as Element).tagName;
   if(blocks.has(tag))text+='\n';
   else if(tag==='TD'||tag==='TH')text+=' | ';
  }else if(n.nodeType===Node.TEXT_NODE)text+=(n.textContent??'').replace(/\s+/g,' ');
  if(text.length>M)throw Error('HTML excede o limite de texto.');
 }
 return [{title:'Documento HTML',lines:text.split('\n').map(x=>x.replace(/^\s*\|\s*/,'').trim()).filter(Boolean)}];
}
export function extractOffice(source:OfficeSource):OfficeSection[]{
 const sections=({docx:fromWord,xlsx:fromExcel,pptx:fromPowerPoint,html:fromHtml,epub:extractEpub})[source.format](source);
 return validate(sections);
}
