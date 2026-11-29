'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {range,excerpt,pixelDiff,summarize,norm,report}=require('../src/modules/pdf/compare-model.ts');
test('F5-05: intervalo limitado e validação de páginas',()=>{assert.deepEqual(range(2,4,4),[2,3,4]);for(const [a,b,c] of [[0,2,5],[2,1,5],[1,6,5],[1,101,200],[NaN,2,3],[1,2.5,4]])assert.throws(()=>range(a,b,c));});
test('F5-05: normaliza espaço e Unicode, mantém acentos e maiúsculas',()=>{assert.equal(norm('  ação\n\t hoje '),'ação hoje');assert.notEqual(norm('ação'),norm('acao'));assert.equal(summarize(1,'a  b','a\nb',0,false).state,'equal');assert.equal(summarize(1,'A','a',0,false).textChanged,true);});
test('F5-05: trechos divergentes limitados e localização após prefixo longo',()=>{const prefix='comum '.repeat(100);const [a,b]=excerpt(prefix+'anterior fim',prefix+'revisado fim');assert.ok(a.includes('anterior'));assert.ok(b.includes('revisado'));assert.ok(a.length<=222);assert.deepEqual(excerpt('igual','igual'),['','']);});
test('F5-05: diferença visual por limiar RGB',()=>{const a=new Uint8ClampedArray([100,100,100,255,40,40,40,255]),b=new Uint8ClampedArray([116,100,100,255,40,57,40,255]);assert.equal(pixelDiff(a,b),1);assert.throws(()=>pixelDiff(a,b.slice(1)));});
test('F5-05: estados textual, visual, geométrico, adicionado e removido',()=>{assert.equal(summarize(1,'a','b',0,false).textChanged,true);assert.equal(summarize(2,'a','a',5,false).visualChanged,true);assert.equal(summarize(2,'a','a',0,true).state,'changed');assert.equal(summarize(3,null,'a',0,true).state,'added');assert.equal(summarize(4,'a',null,0,true).state,'removed');assert.equal(summarize(5,'','',0,false).noText,true);});
test('F5-05: relatório identifica fontes, intervalo, páginas, trechos e limites',()=>{const s=report('A.pdf','B.pdf',[summarize(2,'anterior','novo',8,false)],2,2);for(const x of ['A.pdf','B.pdf','Intervalo: 2–2','Página 2','anterior','novo','sem OCR','Pixels acima do limiar: 8'])assert.ok(s.includes(x));});
test('F5-05: par sintético reabre no PDF.js, textos iguais, alterados e página nova',async()=>{
 const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs');
 const load=name=>getDocument({data:new Uint8Array(fs.readFileSync(path.join(__dirname,'../resources/fixtures',name))),useSystemFonts:true,verbosity:0});
 const a=load('comparacao_A.pdf'),b=load('comparacao_B.pdf');
 try{const [x,y]=await Promise.all([a.promise,b.promise]);assert.equal(x.numPages,3);assert.equal(y.numPages,4);const str=async(d,n)=>(await (await d.getPage(n)).getTextContent()).items.map(i=>i.str??'').join(' ');
 assert.equal(await str(x,1),await str(y,1));assert.notEqual(await str(x,2),await str(y,2));assert.equal(await str(x,3),await str(y,3));assert.ok((await str(y,4)).includes('Pagina nova'));
 }finally{await a.destroy();await b.destroy();}
});
