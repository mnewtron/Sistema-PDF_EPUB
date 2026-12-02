'use strict';
// F6-05B: macro-free, structural conversion. All generated content is text,
// never external relationships, formulas, or user-provided markup.
const {zip}=require('./notebook.cjs');
const MAX_TEXT=512*1024,MAX_LINES=4000,MAX_CELL=32767,MAX_SLIDES=250;
const ns='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const esc=s=>s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff\ufffe\uffff]/gu,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
const types=(parts)=>xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+parts.map(([p,t])=>'<Override PartName="/'+p+'" ContentType="application/vnd.openxmlformats-officedocument.'+t+'+xml"/>').join('')+'</Types>';
const rel=(id,type,target)=>'<Relationship Id="'+id+'" Type="'+ns+'/'+type+'" Target="'+target+'"/>';
const rels=a=>xml+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+a.join('')+'</Relationships>';
function validateSections(sections,limits){
 const maxSections=limits?.maxSections??200,maxText=limits?.maxText??MAX_TEXT,maxLines=limits?.maxLines??MAX_LINES;
 if(!Array.isArray(sections)||sections.length<1||sections.length>maxSections)throw Error('Selecione até '+maxSections+' seções/páginas.');
 let bytes=0,lines=0;
 const result=sections.map(s=>{
  if(!s||typeof s!=='object'||Array.isArray(s)||Object.keys(s).sort().join(',')!=='lines,title'||typeof s.title!=='string'||!s.title.trim()||s.title.length>200||!Array.isArray(s.lines)||s.lines.length>maxLines)throw Error('Seção inválida.');
  bytes+=Buffer.byteLength(s.title);lines+=s.lines.length;
  const content=s.lines.map(l=>{
   if(typeof l!=='string'||l.length>MAX_CELL||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff\ufffe\uffff]/u.test(l))throw Error('Linha inválida ou muito longa.');
   bytes+=Buffer.byteLength(l);return l;
  });
  if(bytes>maxText||lines>maxLines)throw Error('Conteúdo excede o limite de '+(maxText>=1024*1024?Math.round(maxText/(1024*1024))+' MiB':'512 KiB')+'/'+maxLines.toLocaleString('pt-BR')+' linhas por conversão.');
  return {title:s.title,lines:content};
 });
 if(!result.some(s=>s.lines.some(l=>l.trim())))throw Error('Nenhum texto extraível.');
 return result;
}
function validateOfficeJob(j){
 if(!j||Object.keys(j).sort().join(',')!=='format,sections'||!['docx','xlsx','pptx'].includes(j.format))throw Error('Formato Office inválido.');
 return {format:j.format,sections:validateSections(j.sections)};
}
function docx(sections){
 const paragraph=(s,title=false)=>'<w:p><w:r><w:rPr>'+(title?'<w:b/><w:sz w:val="30"/>':'<w:sz w:val="22"/>')+'</w:rPr><w:t xml:space="preserve">'+esc(s)+'</w:t></w:r></w:p>';
 const body=sections.map(s=>paragraph(s.title,true)+s.lines.map(l=>paragraph(l)).join('')).join('');
 return zip([['[Content_Types].xml',types([['word/document.xml','wordprocessingml.document.main']])],['_rels/.rels',rels([rel('rId1','officeDocument','word/document.xml')])],['word/document.xml',xml+'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+body+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>']]);
}
function xlsx(sections){
 const data=[['Seção / página','Linha','Texto extraído'],...sections.flatMap(s=>s.lines.map((l,i)=>[s.title,String(i+1),l]))];
 // All cells are inline text. No formulas, including values beginning with =.
 const rows=data.map((cells,i)=>'<row r="'+(i+1)+'">'+cells.map((s,k)=>'<c r="'+String.fromCharCode(65+k)+(i+1)+'" t="inlineStr"><is><t xml:space="preserve">'+esc(s)+'</t></is></c>').join('')+'</row>').join('');
 return zip([['[Content_Types].xml',types([['xl/workbook.xml','spreadsheetml.sheet.main'],['xl/worksheets/sheet1.xml','spreadsheetml.worksheet']])],['_rels/.rels',rels([rel('rId1','officeDocument','xl/workbook.xml')])],['xl/workbook.xml',xml+'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="'+ns+'"><sheets><sheet name="Texto extraído" sheetId="1" r:id="rId1"/></sheets></workbook>'],['xl/_rels/workbook.xml.rels',rels([rel('rId1','worksheet','worksheets/sheet1.xml')])],['xl/worksheets/sheet1.xml',xml+'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="1" width="22" customWidth="1"/><col min="2" max="2" width="12" customWidth="1"/><col min="3" max="3" width="85" customWidth="1"/></cols><sheetData>'+rows+'</sheetData></worksheet>']]);
}
function splitSlides(sections){
 const slides=[];
 for(const s of sections){
  const chunks=[];
  for(const line of s.lines){
   const chars=Array.from(line);
   if(!chars.length)chunks.push('');
   for(let i=0;i<chars.length;i+=64)chunks.push(chars.slice(i,i+64).join(''));
  }
  if(!chunks.length)chunks.push('');
  for(let i=0;i<chunks.length;i+=10){
   slides.push({title:s.title+(chunks.length>10?' · parte '+(i/10+1):''),lines:chunks.slice(i,i+10)});
   if(slides.length>MAX_SLIDES)throw Error('Apresentação excede 250 slides; selecione menos páginas.');
  }
 }
 return slides;
}
function pptx(sections){
 const t={...require('./office-ppt-template.json')},slides=splitSlides(sections);
 const slideXml=t['ppt/slides/slide1.xml'],slideRels=t['ppt/slides/_rels/slide1.xml.rels'];
 delete t['ppt/slides/slide1.xml'];delete t['ppt/slides/_rels/slide1.xml.rels'];
 t['ppt/presentation.xml']=t['ppt/presentation.xml'].replace(/<p:sldIdLst>.*?<\/p:sldIdLst>/s,'<p:sldIdLst>'+slides.map((_,i)=>'<p:sldId id="'+(256+i)+'" r:id="rId'+(7+i)+'"/>').join('')+'</p:sldIdLst>');
 t['ppt/_rels/presentation.xml.rels']=t['ppt/_rels/presentation.xml.rels'].replace(/<Relationship[^>]*Type="[^"]*\/slide"[^>]*\/>/,slides.map((_,i)=>rel('rId'+(i+7),'slide','slides/slide'+(i+1)+'.xml')).join(''));
 t['[Content_Types].xml']=t['[Content_Types].xml'].replace(/<Override PartName="\/ppt\/slides\/slide1.xml"[^>]*\/>/,slides.map((_,i)=>'<Override PartName="/ppt/slides/slide'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>').join(''));
 slides.forEach((s,i)=>{
  t['ppt/slides/slide'+(i+1)+'.xml']=slideXml.replace('MR_TITLE',()=>esc(s.title)).replace('<a:p><a:r><a:rPr sz="1700"/><a:t>MR_BODY</a:t></a:r></a:p>',()=>s.lines.map(l=>'<a:p><a:r><a:rPr sz="1700"/><a:t>'+esc(l)+'</a:t></a:r></a:p>').join(''));
  t['ppt/slides/_rels/slide'+(i+1)+'.xml.rels']=slideRels;
 });
 return zip(Object.entries(t).map(([n,v])=>[n,typeof v==='string'?v:Buffer.from(v.base64,'base64')]));
}
function makeOffice(raw){
 const j=validateOfficeJob(raw);return ({docx,xlsx,pptx})[j.format](j.sections);
}
// Only typed, bounded text reaches the PDF printing renderer, not raw input files.
function documentHtml(raw,limits){
 const sections=validateSections(raw,limits);
 return '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><title>MarcialReader — conversão estrutural</title><style>@page{size:A4;margin:17mm}body{font:11pt Arial,sans-serif;line-height:1.5;color:#17243b}h1{font-size:18pt;color:#1256a0;break-after:avoid}p{white-space:pre-wrap;overflow-wrap:anywhere;margin:4px 0}.section+.section{break-before:page}</style><body>'+sections.map(s=>'<section class="section"><h1>'+esc(s.title)+'</h1>'+s.lines.map(l=>'<p>'+esc(l)+'</p>').join('')+'</section>').join('')+'</body></html>';
}
module.exports={validateSections,validateOfficeJob,makeOffice,splitSlides,documentHtml};
