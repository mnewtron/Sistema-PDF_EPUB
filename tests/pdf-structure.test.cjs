'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {INITIAL,validatePlan,originalPdf,verifyOriginal,preparePdf,createStructureLab}=require('../src/main/pdf-structure.cjs');
const fresh=()=>structuredClone(INITIAL);
const internal={page:1,label:'Ir para página 3',kind:'internal',targetPage:3,url:''};
const external={page:2,label:'Portal',kind:'external',targetPage:1,url:'https://example.com/'};
const full=()=>({...fresh(),title:'Título revisado',author:'Autor de teste',subject:'Organização',keywords:'leitura, revisão',header:'Cabeçalho',footer:'Rodapé',watermark:'RASCUNHO',numbering:true,from:2,to:3,links:[internal,external],bookmarks:[{title:'Introdução',page:1},{title:'Conclusão',page:3}],attachment:'Nota em português\nSegunda linha'});
async function read(plan,fn){
 const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs');
 const result=preparePdf(plan),task=getDocument({data:new Uint8Array(result.bytes),useSystemFonts:true,verbosity:0});
 try{const doc=await task.promise;await fn(doc,result);}finally{await task.destroy();}
}
async function pageText(doc,n){return (await (await doc.getPage(n)).getTextContent()).items.map(i=>i.str??'').join(' ');}
test('F5-04: fixture determinística verificada e restauração byte a byte',()=>{
 assert.deepEqual(verifyOriginal(),originalPdf());const r=preparePdf(fresh());assert.equal(r.edited,false);assert.deepEqual(r.bytes,originalPdf());
 assert.throws(()=>preparePdf(fresh(),Buffer.from('%PDF-1.4')));
});
test('F5-04: preserva prefixo inteiro da fixture incremental e xref',()=>{
 const source=originalPdf(),r=preparePdf(full());assert.equal(r.edited,true);
 assert.deepEqual(r.bytes.subarray(0,source.length),source);
 const s=r.bytes.toString('latin1'),prev=Number(source.toString('latin1').match(/startxref\n(\d+)/)[1]);
 assert.ok(s.slice(source.length).includes('/Prev '+prev));const offset=Number(s.match(/startxref\n(\d+)\n%%EOF\n$/)[1]);assert.equal(s.slice(offset,offset+4),'xref');
});
test('F5-04: metadados unicode e título escapado reabrem no PDF.js',async()=>{
 const p={...full(),title:'Título (revisão) \\ <obj> café'};
 await read(p,async doc=>{const {info}=await doc.getMetadata();assert.equal(info.Title,p.title);assert.equal(info.Author,p.author);assert.equal(info.Subject,p.subject);assert.equal(info.Keywords,p.keywords);assert.equal(doc.numPages,3);});
});
test('F5-04: cabeçalho, rodapé, marca-d’água e número só no intervalo',async()=>{
 await read(full(),async doc=>{for(let n=1;n<=3;n++){const t=await pageText(doc,n);assert.ok(t.includes('Conteúdo original de demonstração.'));assert.ok(t.includes('Este texto permanece selecionável e intacto.'));for(const value of ['Cabeçalho','Rodapé','RASCUNHO','Página '+n+' / 3'])assert.equal(t.includes(value),n>=2);}});
});
test('F5-04: links internos e HTTPS incorporados, destinos reais e sem JavaScript',async()=>{
 await read(full(),async doc=>{const a=(await (await doc.getPage(1)).getAnnotations())[0],b=(await (await doc.getPage(2)).getAnnotations())[0];assert.equal(a.subtype,'Link');assert.equal(await doc.getPageIndex(a.dest[0]),2);assert.equal(b.url,external.url);assert.equal((await (await doc.getPage(3)).getAnnotations()).length,0);assert.equal(await doc.hasJSActions(),false);});
});
test('F5-04: marcadores ordenados e destinos recuperáveis',async()=>{
 await read(full(),async doc=>{const outline=await doc.getOutline();assert.equal(outline.length,2);assert.equal(outline[0].title,'Introdução');assert.equal(await doc.getPageIndex(outline[0].dest[0]),0);assert.equal(await doc.getPageIndex(outline[1].dest[0]),2);});
});
test('F5-04: anexo TXT incorporado com acentos, múltiplas linhas e bytes intactos',async()=>{
 const p=full();await read(p,async doc=>{const a=await doc.getAttachments();assert.equal(a.size,1);assert.equal(a.get('nota-estudo.txt').filename,'nota-estudo.txt');assert.equal(Buffer.from(await doc.getAttachmentContent('nota-estudo.txt')).toString('utf8'),p.attachment);});
});
test('F5-04: remoção de elementos links marcadores e anexo preserva texto e metadados',async()=>{
 const p={...fresh(),title:'Título novo'};
 await read(p,async doc=>{assert.equal(await doc.getOutline(),null);assert.equal(await doc.getAttachments(),null);for(let i=1;i<=3;i++){assert.equal((await (await doc.getPage(i)).getAnnotations()).length,0);assert.ok((await pageText(doc,i)).includes('Conteúdo original'));}});
});
test('F5-04: limites, campos desconhecidos, controles e protocolos perigosos recusados',()=>{
 for(const p of [{...fresh(),path:'x.pdf'},{...fresh(),from:3,to:1},{...fresh(),header:'a\n'},{...fresh(),header:'😀'},{...fresh(),attachment:'x'.repeat(2001)},{...fresh(),bookmarks:[{page:0,title:'x'}]},{...fresh(),links:[internal,internal]},{...fresh(),links:[{...internal,targetPage:4}]},...['file:///C:/foo','javascript:alert(1)','http://example.com','https://a:b@example.com','https://example.com/\n'].map(url=>({...fresh(),links:[{...external,url}]}))])assert.throws(()=>validatePlan(p));
});
test('F5-04: texto não injeta operadores, ações ou objetos no PDF',async()=>{
 const p={...fresh(),header:'endobj /JavaScript (x)',attachment:'endstream\nendobj\n1 0 obj'};
 await read(p,async doc=>{assert.equal(await doc.hasJSActions(),false);assert.ok((await pageText(doc,1)).includes('endobj /JavaScript (x)'));assert.equal(Buffer.from(await doc.getAttachmentContent('nota-estudo.txt')).toString(),p.attachment);});
});
test('F5-04: IPC restrita, falha preserva cópia, cancelamento e sobrescrita exclusiva',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'f504-')),destination=path.join(dir,'copia.pdf');
 const frame={url:'marcialreader://app/index.html'},webContents={mainFrame:frame},win={webContents,isDestroyed:()=>false},event={sender:webContents,senderFrame:frame},dialog={showSaveDialog:async()=>({canceled:true})};
 const lab=createStructureLab({dialog,getWindow:()=>win});
 try{assert.equal(lab.prepare({},full()).ok,false);assert.equal(lab.prepare(event,{...full(),path:'x'}).ok,false);assert.equal((await lab.save(event)).ok,false);
 assert.equal(lab.prepare(event,full()).ok,true);assert.equal(lab.prepare(event,{...full(),from:4}).ok,false);assert.equal((await lab.save(event)).value.canceled,true);
 dialog.showSaveDialog=async()=>({canceled:false,filePath:destination});assert.equal((await lab.save(event)).ok,true);const saved=fs.readFileSync(destination);assert.deepEqual(saved,preparePdf(full()).bytes);
 assert.equal((await lab.save(event)).ok,false);assert.deepEqual(fs.readFileSync(destination),saved);
 assert.equal(lab.cancel(event).ok,true);assert.equal((await lab.save(event)).ok,false);
 assert.equal(lab.prepare(event,fresh()).value.edited,false);assert.equal((await lab.save(event)).ok,false);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
