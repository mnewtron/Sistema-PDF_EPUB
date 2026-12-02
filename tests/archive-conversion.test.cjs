'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {makeEpub,epubParts}=require('../src/main/epub-conversion.cjs'),{makePdfa}=require('../src/main/pdfa-conversion.cjs'),{validateJob,createConversionService}=require('../src/main/pdf-conversion.cjs'),{zip}=require('../src/main/notebook.cjs'),{readSource}=require('../src/main/office-import.cjs'),{validateArchive}=require('../src/main/epub-archive.cjs'),{conversionPages}=require('../src/modules/pdf/conversion-model.ts');
const {extractEpub}=require('../src/renderer/epub-import.ts');
global.DOMParser=require('@xmldom/xmldom').DOMParser;global.Node={ELEMENT_NODE:1,TEXT_NODE:3};
const fixture=n=>path.join(__dirname,'../resources/fixtures',n),raw=n=>fs.readFileSync(fixture(n));
const sections=[{title:'Página 1',lines:['Ação & <revisão>']},{title:'Página 3',lines:['Fim do estudo.']}];
const job={format:'epub',sections};
const image=raw('imagem_teste_a.jpg'),pdfa={format:'pdfa',dpi:150,images:[{page:1,bytes:image},{page:3,bytes:image}]};
function temp(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mr-archive-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const project=path.join(dir,'project');fs.mkdirSync(project);return {dir,project};}
test('F6-05C: EPUB 3, mimetype inicial sem compressão, sumário e ordem',async()=>{
 const b=makeEpub(job);assert.equal(b.readUInt32LE(0),0x04034b50);assert.equal(b.readUInt16LE(8),0);assert.equal(b.subarray(30,38).toString(),'mimetype');assert.equal(b.subarray(38,58).toString(),'application/epub+zip');
 await validateArchive(b);const parts=await epubParts(b);
 assert.match(parts['EPUB/package.opf'],/version="3.0"/);assert.match(parts['EPUB/nav.xhtml'],/Página 3/);assert.match(parts['EPUB/chapter1.xhtml'],/Ação &amp; &lt;revisão&gt;/);
 assert.deepEqual(extractEpub({format:'epub',parts}).map(s=>s.title),['Página 1','Página 3']);
});
test('F6-05C: EPUB rejeita contrato inválido, texto vazio e marcação ativa como texto literal',async()=>{
 for(const j of [null,{...job,path:'x'},{format:'epub',sections:[]},{format:'epub',sections:[{title:'x',lines:[' ']}]}])assert.throws(()=>makeEpub(j));
 const parts=await epubParts(makeEpub({format:'epub',sections:[{title:'X',lines:['<script>alert(1)</script>']}]}));assert.doesNotMatch(parts['EPUB/chapter1.xhtml'],/<script>/);
});
test('F6-05C: EPUB 2 e 3, ordem e originais preservados',async()=>{
 for(const version of [2,3]){const n='MarcialReader_teste_epub'+version+'.epub',before=raw(n),s=await readSource(fixture(n));assert.equal(s.format,'epub');const chapters=extractEpub(s);assert.equal(chapters.length,3);assert.match(chapters[0].title,/Introdução/);assert.match(chapters[1].title,/Navegação/);assert.match(chapters[2].title,/Personalização/);assert.deepEqual(raw(n),before);}
});
test('F6-05C: EPUB inválido, protegido, DTD e JS rejeitados',async()=>{
 const base=[['mimetype','application/epub+zip'],['META-INF/container.xml','<container/>']];
 for(const n of ['META-INF/encryption.xml','script.js'])await assert.rejects(epubParts(zip([...base,[n,'x']])));
 await assert.rejects(epubParts(zip([base[0],['META-INF/container.xml','<!DOCTYPE x><x/>']])));
 const safeDoctypeZip=zip([
  ...base,
  ['EPUB/package.opf','<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0"><manifest><item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/></spine></package>'],
  ['EPUB/c1.xhtml','<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.1//EN" "http://www.w3.org/TR/xhtml11/DTD/xhtml11.dtd"><html xmlns="http://www.w3.org/1999/xhtml"><head><title>Cap 1</title></head><body><p>Olá mundo</p></body></html>']
 ]);
 const safeParts=await epubParts(safeDoctypeZip);
 assert.match(safeParts['EPUB/c1.xhtml'],/Olá mundo/);
 assert.doesNotMatch(safeParts['EPUB/c1.xhtml'],/<!DOCTYPE/i);
 await assert.rejects(epubParts(raw('invalido.epub')));await assert.rejects(epubParts(raw('caminho_invalido.epub')));
});
test('F6-05C: EPUB ativo rejeitado na extração, referências externas não seguidas',async()=>{
 const s=await readSource(fixture('epub_conteudo_ativo_teste.epub'));assert.throws(()=>extractEpub(s),/ativo bloqueado/);
 const p=await epubParts(makeEpub(job));p['EPUB/package.opf']=p['EPUB/package.opf'].replace('href="chapter1.xhtml"','href="https://example.invalid/chapter.xhtml"');assert.throws(()=>extractEpub({parts:p}),/não local/);
});
test('F6-05C: EPUB segue spine, não ordem do ZIP ou manifesto',async()=>{
 const p=await epubParts(makeEpub(job));p['EPUB/package.opf']=p['EPUB/package.opf'].replace('<itemref idref="c0"/><itemref idref="c1"/>','<itemref idref="c1"/><itemref idref="c0"/>');assert.deepEqual(extractEpub({parts:p}).map(s=>s.title),['Página 3','Página 1']);
});
test('F6-05C: seleção e limites EPUB e PDF/A',()=>{assert.deepEqual(conversionPages('range',10,1,'5, 2-3','epub'),[2,3,5]);assert.equal(conversionPages('all',500,1,'','epub').length,500);assert.throws(()=>conversionPages('all',26,1,'','pdfa'));assert.equal(conversionPages('all',25,1,'','pdfa').length,25);});
test('MEL-03: EPUB suporta livro longo (>200 páginas e >5.000 linhas), imagens e itálico/cursiva',async()=>{
 const {buildEpubBlocks,isItalicFont,isBoldFont}=require('../src/modules/pdf/conversion-model.ts');
 assert.equal(isItalicFont('BrushScriptMT'),true);
 assert.equal(isItalicFont('Garamond-Italic'),true);
 assert.equal(isItalicFont('RegularFont','',[12,0,2.5,12,0,0]),true);
 assert.equal(isBoldFont('SegoeUI-Bold'),true);
 const blocks=buildEpubBlocks([
  {str:'Carta nº 1',transform:[18,0,3,18,72,720],height:18,width:90,fontName:'f1'},
  {str:'Prezado Caos,',transform:[12,0,0,12,72,690],height:12,width:80,fontName:'f2'},
  {str:'Pelo menos é ',transform:[12,0,0,12,96,660],height:12,width:70,fontName:'f2'},
  {str:'assim que dizem.',transform:[12,0,0,12,166,660],height:12,width:90,fontName:'f3'}
 ],{},{f1:'Garamond-Italic',f2:'Garamond-Regular',f3:'Garamond-BoldItalic'});
 assert.equal(blocks[0].kind,'h2');
 assert.equal(blocks[0].runs[0].italic,true);
 assert.equal(blocks.some(b=>b.runs.some(r=>r.bold&&r.italic)),true);
 const png=raw('imagem_teste_b.png');
 const longSections=Array.from({length:260},(_,i)=>({
  title:'Página '+(i+1),
  blocks:i===0?blocks:Array.from({length:25},(_,k)=>({kind:'p',runs:[{text:'Linha '+(k+1)+' da página '+(i+1)+' do livro completo.'}]})),
  ...(i===0?{images:[{id:'capa_p1',mediaType:'image/jpeg',bytes:image,alt:'Ilustração 1'},{id:'fig_p1',mediaType:'image/png',bytes:png,alt:'Ilustração 2'}]}:{})
 }));
 const epub=makeEpub({format:'epub',title:'Livro Completo',sections:longSections});
 await validateArchive(epub);
 const parts=await epubParts(epub);
 assert.match(parts['EPUB/package.opf'],/Livro Completo/);
 assert.match(parts['EPUB/package.opf'],/href="images\/capa_p1\.jpg"/);
 assert.match(parts['EPUB/package.opf'],/href="images\/fig_p1\.png"/);
 assert.match(parts['EPUB/chapter1.xhtml'],/<em>Carta nº 1<\/em>/);
 assert.match(parts['EPUB/chapter1.xhtml'],/<strong><em>assim que dizem\.<\/em><\/strong>/);
 assert.match(parts['EPUB/chapter1.xhtml'],/<img src="images\/capa_p1\.jpg"/);
 assert.ok(parts['EPUB/chapter260.xhtml']);
 assert.throws(()=>makeEpub({format:'epub',sections:[{title:'X',lines:['ok'],images:[{id:'bad',mediaType:'image/jpeg',bytes:Buffer.from('not-a-jpeg-123456'),alt:'x'}]}]}));
});
test('MEL-11: sobrescrito na mesma linha, título espaçado e agrupamento em capítulos reais',()=>{
 const {buildEpubBlocks,groupPagesIntoChapters}=require('../src/modules/pdf/conversion-model.ts');
 const blocks=buildEpubBlocks([
  {str:'C',transform:[18,0,0,18,70,750],height:18,width:10,fontName:'f1'},
  {str:'A',transform:[18,0,0,18,84,750],height:18,width:10,fontName:'f1'},
  {str:'P',transform:[18,0,0,18,98,750],height:18,width:10,fontName:'f1'},
  {str:'Carta n',transform:[12,0,0,12,70,710],height:12,width:42,fontName:'f2'},
  {str:'º',transform:[7,0,0,7,112,714],height:7,width:5,fontName:'f2'},
  {str:' 1',transform:[12,0,0,12,118,710],height:12,width:12,fontName:'f2'}
 ],{},{f1:'Regular',f2:'SegoePrint'});
 assert.equal(blocks[0].runs.map(r=>r.text).join(''),'CAP');
 assert.equal(blocks[1].runs.map(r=>r.text).join(''),'Carta nº 1');
 assert.equal(blocks[1].runs[0].italic,true);
 const grouped=groupPagesIntoChapters([
  {page:1,blocks:[{kind:'h1',runs:[{text:'Capítulo 1'}]},{kind:'p',runs:[{text:'Início de um parágrafo que continua'}]},{kind:'p',runs:[{text:'1'}]}],images:[]},
  {page:2,blocks:[{kind:'p',runs:[{text:'na página seguinte sem quebrar.'}]},{kind:'p',runs:[{text:'2'}]}],images:[]},
  {page:3,blocks:[{kind:'h1',runs:[{text:'Capítulo 2'}]},{kind:'p',runs:[{text:'Segundo capítulo.'}]}],images:[]}
 ],new Map([[1,'Capítulo 1'],[3,'Capítulo 2']]),'Livro');
 assert.equal(grouped.length,2);
 assert.equal(grouped[0].title,'Capítulo 1');
 assert.equal(grouped[0].blocks[1].runs.map(r=>r.text).join(''),'Início de um parágrafo que continua na página seguinte sem quebrar.');
 assert.equal(grouped[1].title,'Capítulo 2');
 const {hasUnmappedGlyphs,isCorruptedText,blocksFromOcrText}=require('../src/modules/pdf/conversion-model.ts');
 assert.equal(hasUnmappedGlyphs([{str:'Prezad\u0000 Cao\u0000,',width:80,height:12}]),true);
 assert.equal(hasUnmappedGlyphs([{str:'',width:6,height:12},{str:'',width:6,height:12}]),true);
 assert.equal(hasUnmappedGlyphs([{str:'Texto normal em português.',width:120,height:12}]),false);
 assert.equal(isCorruptedText([{kind:'p',runs:[{text:'E ão, C lt q r ma c a a rv re, ? po to q e e o eu i ão c se ui os c st ui u a.'}]}]),true);
 assert.equal(isCorruptedText([{kind:'p',runs:[{text:'Pelo menos é assim que o meu irmão disse que te chamam. Eu perguntei se algum dos amigos dele precisava de umas cartas extras.'}]}]),false);
 const ocrBlocks=blocksFromOcrText('CAPÍTULO UM\n\nPrezado Caos,\nPelo menos é assim que me disseram.\n\nEntão, oi, eu me chamo Ella.',true);
 assert.equal(ocrBlocks[0].kind,'h2');
 assert.equal(ocrBlocks[1].runs[0].italic,true);
 assert.match(ocrBlocks[2].runs[0].text,/me chamo Ella/);
});
test('F6-05C: candidato PDF/A-2b, ICC real, XMP, xref e página por imagem',()=>{
 const r=makePdfa(pdfa,validateJob),b=r.bytes,s=b.toString('latin1');assert.equal(r.pages,2);assert.match(s,/^%PDF-1\.7/);assert.match(s,/<pdfaid:part>2<\/pdfaid:part>/);assert.match(s,/<pdfaid:conformance>B<\/pdfaid:conformance>/);assert.match(s,/\/OutputIntents/);assert.match(s,/\/ICCBased/);assert.match(s,/\/Count 2/);assert.equal((s.match(/\/Subtype \/Image /g)||[]).length,2);assert.doesNotMatch(s,/\/Encrypt|\/JavaScript|\/Annots/);
 const x=Number(/startxref\n(\d+)/.exec(s)[1]);assert.equal(s.slice(x,x+4),'xref');
 const icc=Buffer.from(require('../src/main/pdfa-srgb.json').profile,'base64');assert.equal(icc.readUInt32BE(0),icc.length);assert.equal(icc.toString('ascii',36,40),'acsp');assert.equal(icc.toString('ascii',16,20),'RGB ');
});
test('F6-05C: PDF/A rejeita resolução, PNG, CMYK, ordem e campos inválidos',()=>{
 for(const j of [{...pdfa,dpi:123},{...pdfa,path:'x'},{...pdfa,images:[]},{...pdfa,images:[{page:1,bytes:raw('imagem_teste_b.png')}]},{...pdfa,images:[{page:1,bytes:raw('imagem_teste_cmyk.jpg')}]},{...pdfa,images:[{page:3,bytes:image},{page:2,bytes:image}]}])assert.throws(()=>makePdfa(j,validateJob));
});
test('F6-05C: PDF/A IPC cancelamento, destino exclusivo e bloqueio do projeto',async t=>{
 const {dir,project}=temp(t),frame={url:'marcialreader://app/index.html'},wc={mainFrame:frame},win={isDestroyed:()=>false,webContents:wc},e={sender:wc,senderFrame:frame},d={showSaveDialog:async()=>({canceled:true})};
 const svc=createConversionService({getWindow:()=>win,hasPdf:id=>id==='pdf',dialog:d,projectRoot:project});assert.equal((await svc({},'pdf',pdfa)).ok,false);assert.equal((await svc(e,'invalid',pdfa)).ok,false);assert.equal((await svc(e,'pdf',pdfa)).value.canceled,true);
 const f=path.join(dir,'archive.pdf');d.showSaveDialog=async()=>({canceled:false,filePath:f});assert.equal((await svc(e,'pdf',pdfa)).ok,true);const before=fs.readFileSync(f);assert.equal((await svc(e,'pdf',pdfa)).ok,false);assert.deepEqual(fs.readFileSync(f),before);d.showSaveDialog=async()=>({canceled:false,filePath:path.join(project,'blocked.pdf')});assert.match((await svc(e,'pdf',pdfa)).error,/fora da pasta/);
});
