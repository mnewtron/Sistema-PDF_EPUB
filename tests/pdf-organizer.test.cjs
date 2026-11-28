'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {initialPlan,movePage,turnPage,validatePlan,extractionPlan,changedPlan}=require('../src/modules/pdf/organizer-model.ts');
const {derive}=require('../scripts/pdf-organizer-worker.cjs'),{createPdfService}=require('../src/main/pdf-service.cjs'),{ORIGIN}=require('../src/main/security.cjs');
const src=path.resolve(__dirname,'../resources/fixtures/estudo_A.pdf');
test('organizador preserva todas as páginas exatamente uma vez e limites explícitos',()=>{
 assert.equal(initialPlan(500).length,500);for(const x of [0,501,1.5,NaN])assert.throws(()=>initialPlan(x));
 for(const x of [[{page:1,rotation:0},{page:1,rotation:90}],[{page:1,rotation:45},{page:2,rotation:0}],[{page:3,rotation:0},{page:2,rotation:0}],[]])assert.throws(()=>validatePlan(x,2));
});
test('mover antes/depois ou diretamente mantém plano original imutável',()=>{
 const a=initialPlan(4),b=movePage(a,0,3);assert.deepEqual(b.map(x=>x.page),[2,3,4,1]);assert.deepEqual(a.map(x=>x.page),[1,2,3,4]);assert.equal(movePage(a,-1,0),a);assert.equal(movePage(a,0,4),a);
});
test('rotação individual permanece associada à página depois de mudança de ordem',()=>{
 let a=initialPlan(3);a=turnPage(a,1,-1);a=movePage(a,1,0);assert.deepEqual(a[0],{page:2,rotation:270});a=turnPage(a,0,1);assert.equal(a[0].rotation,0);assert.equal(a[1].rotation,0);
});
test('mapeamento inverso da API PDF.js e giros por posição de destino',()=>{
 let a=movePage(initialPlan(4),3,1);a=turnPage(a,1,1);
 assert.deepEqual(extractionPlan(a,4),{document:null,pageIndices:[0,2,3,1],mrRotationOffsets:[0,90,0,0]});
 assert.equal(changedPlan(a),true);assert.equal(changedPlan(initialPlan(4)),false);
});
test('worker derivado exclusivamente de PDF.js fixado e falha fechada em divergências',async()=>{
 const source=await fs.readFile(path.resolve(__dirname,'../node_modules/pdfjs-dist/build/pdf.worker.mjs'));
 const out=derive(source);assert.match(out,/this\.mrRotationOffsets\[pageIndex\]/);assert.match(out,/MarcialReader: invalid page rotations/);assert.throws(()=>derive(Buffer.from('changed')),/divergente/);
 assert.equal((out.match(/this\.mrRotationOffsets\[pageIndex\]/g)||[]).length,1);
});
function event(){const frame={url:ORIGIN},wc={mainFrame:frame},win={webContents:wc,isDestroyed:()=>false};return {win,ev:{sender:wc,senderFrame:frame}};}
test('salvar organizado exige lease PDF, origem, bytes limitados, seletor e exclusividade',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'mr-organize-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));const out=path.join(dir,'copy.pdf'),{win,ev}=event();
 let filePath=out,canceled=true,calls=0;const svc=createPdfService({showOpenDialog:async()=>({filePaths:[src],canceled:false}),showSaveDialog:async()=>{calls++;return {filePath,canceled};}},()=>win,{getPdfDirectory:()=>'',setPdfDirectory:()=>{}});
 const r=await svc.open(ev,1),id=r.value.files[0].id,bytes=await fs.readFile(src);
 assert.equal((await svc.saveOrganizedCopy({},id,bytes)).ok,false);assert.equal((await svc.saveOrganizedCopy(ev,'no',bytes)).ok,false);assert.equal((await svc.saveOrganizedCopy(ev,id,Buffer.from('invalid'))).ok,false);assert.equal((await svc.saveOrganizedCopy(ev,id,bytes,out)).ok,false);assert.equal(calls,0);
 assert.equal((await svc.saveOrganizedCopy(ev,id,bytes)).value.canceled,true);await assert.rejects(fs.stat(out));
 canceled=false;assert.equal((await svc.saveOrganizedCopy(ev,id,bytes)).ok,true);assert.deepEqual(await fs.readFile(out),bytes);assert.equal((await svc.saveOrganizedCopy(ev,id,bytes)).ok,false);
 filePath=src;assert.equal((await svc.saveOrganizedCopy(ev,id,bytes)).ok,false);assert.deepEqual(await fs.readFile(src),bytes);
 svc.release(ev,id);assert.equal((await svc.saveOrganizedCopy(ev,id,bytes)).ok,false);
});
test('salvar organizado recusa destino inválido e lease fechado durante diálogo',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'mr-organize-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));const {win,ev}=event();let mode='txt',finish;
 const svc=createPdfService({showOpenDialog:async()=>({filePaths:[src],canceled:false}),showSaveDialog:()=>mode==='txt'?Promise.resolve({filePath:path.join(dir,'x.txt'),canceled:false}):new Promise(r=>{finish=r;})},()=>win,{getPdfDirectory:()=>'',setPdfDirectory:()=>{}});
 const id=(await svc.open(ev,1)).value.files[0].id,bytes=await fs.readFile(src);assert.equal((await svc.saveOrganizedCopy(ev,id,bytes)).ok,false);
 mode='wait';const pending=svc.saveOrganizedCopy(ev,id,bytes);svc.release(ev,id);finish({filePath:path.join(dir,'new.pdf'),canceled:false});assert.equal((await pending).ok,false);assert.deepEqual(await fs.readdir(dir),[]);
});

const {orientPage,pageOrientation}=require('../src/modules/pdf/organizer-model.ts');
test('orientação retrato/paisagem respeita dimensões efetivas e é idempotente',()=>{
 const p=initialPlan(2),a=orientPage(p,0,400,600,'landscape');
 assert.equal(a[0].rotation,90);assert.equal(a[1].rotation,0);assert.equal(pageOrientation(400,600,a[0].rotation),'landscape');
 assert.equal(orientPage(a,0,400,600,'landscape'),a);
 const b=orientPage(a,0,400,600,'portrait');assert.equal(b[0].rotation,0);assert.equal(pageOrientation(400,600,b[0].rotation),'portrait');
});
test('orientação intrínseca paisagem, rotação anterior, páginas quadradas e dados inválidos',()=>{
 let p=initialPlan(2);
 assert.equal(orientPage(p,0,600,400,'landscape'),p);
 p=orientPage(p,0,600,400,'portrait');assert.equal(p[0].rotation,90);
 const moved=movePage(p,0,1);assert.equal(pageOrientation(600,400,moved[1].rotation),'portrait');
 for(const [w,h] of [[400,400],[NaN,500],[0,600]])assert.equal(orientPage(p,1,w,h,'landscape'),p);
});
const advanced=require('../src/modules/pdf/advanced-organizer.ts');
test('exclusão e duplicação preservam o plano original e não permitem documento vazio',()=>{
 const p=initialPlan(3),d=advanced.duplicatePage(p,1);assert.deepEqual(d.map(x=>x.page),[1,2,2,3]);assert.notEqual(d[1],d[2]);assert.deepEqual(advanced.removePage(d,0).map(x=>x.page),[2,2,3]);
 assert.equal(advanced.removePage(p.slice(0,1),0).length,1);assert.equal(advanced.duplicatePage(initialPlan(500),0).length,500);assert.ok(advanced.advancedChanged(d,3));assert.equal(advanced.advancedChanged(p,3),false);
});
test('intervalos de posições ordenados, estritos, sem repetição e fora do limite',()=>{
 assert.deepEqual(advanced.parsePositions('3,1-2,5',5),[2,0,1,4]);for(const s of ['', '0','1,1','1-2,2','3-1','1,,2','01','2.0','6','1e1'])assert.throws(()=>advanced.parsePositions(s,5));assert.throws(()=>advanced.parsePositions('1',501));
});
test('inserção e união em posição exata, inclusive origem e ordem inversa',()=>{
 const p=initialPlan(2),a=advanced.insertPages(p,1,3,'3,1',1);assert.deepEqual(a.map(x=>[advanced.sourceOf(x),x.page]),[[0,1],[1,3],[1,1],[0,2]]);
 assert.throws(()=>advanced.insertPages(initialPlan(500),1,1,'1',500));assert.throws(()=>advanced.insertPages(p,0,3,'1',1));assert.throws(()=>advanced.insertPages(p,1,3,'1',3));
});
test('dividir em duas partes complementares não altera o plano',()=>{
 const p=initialPlan(5),parts=advanced.splitPlan(p,2);assert.deepEqual(parts.map(x=>x.map(y=>y.page)),[[1,2],[3,4,5]]);for(const n of [0,5,2.5,NaN])assert.throws(()=>advanced.splitPlan(p,n));
});
test('grupos de extração representam origem, duplicações, rotações e destinos densos',()=>{
 const p=[{page:2,rotation:90},{source:1,page:2,rotation:0},{page:1,rotation:0},{page:2,rotation:180},{source:1,page:1,rotation:0}];
 assert.deepEqual(advanced.pageGroups(p,[2,2]),[{source:0,includePages:[0,1],pageIndices:[2,0]},{source:1,includePages:[0,1],pageIndices:[4,1]},{source:0,includePages:[1],pageIndices:[3]}]);
 for(const x of [[],[{page:3,rotation:0}],[{page:1,rotation:45}],[{source:2,page:1,rotation:0}]])assert.throws(()=>advanced.pageGroups(x,[2,2]));
});

const processing=require('../src/modules/pdf/processing-model.ts');
test('recorte em milímetros acompanha as quatro rotações e a origem deslocada',()=>{
 const view=[10,20,210,320],m={left:25.4,top:12.7,right:6.35,bottom:2.54};
 assert.deepEqual(processing.cropBox(view,0,1,m),[82,27.2,192,284]);
 assert.deepEqual(processing.cropBox(view,90,1,m),[46,92,202.8,302]);
 assert.deepEqual(processing.cropBox(view,180,1,m),[28,56,138,312.8]);
 assert.deepEqual(processing.cropBox(view,270,1,m),[17.2,38,174,248]);
 assert.deepEqual(processing.cropBox(view,0,2,m),[46,23.6,201,302]);
});
test('recorte rejeita margens negativas, não finitas, excessivas e geometria incorreta',()=>{
 const v=[0,0,100,100],m={left:0,top:0,right:0,bottom:0};
 for(const n of [-1,Infinity,NaN,1000])assert.throws(()=>processing.cropBox(v,0,1,{...m,left:n}));
 assert.throws(()=>processing.cropBox(v,45,1,m));assert.throws(()=>processing.cropBox(v,0,0,m));assert.deepEqual(processing.cropBox(v,0,1,m),v);
});
test('economia calculada em bytes e porcentagem sem aceitar tamanho de saída maior',()=>{
 assert.deepEqual(processing.sizeChange(1000,750),{saved:250,percent:25,smaller:true});
 assert.equal(processing.sizeChange(100,100).smaller,false);assert.equal(processing.sizeChange(100,101).smaller,false);assert.throws(()=>processing.sizeChange(0,100));
});
test('qualidades de digitalização são limitadas em DPI e pixels',()=>{
 const h=processing.scanDimensions(600,800,'high'),b=processing.scanDimensions(600,800,'balanced'),s=processing.scanDimensions(600,800,'small');
 assert.ok(h.width>b.width&&b.width>s.width);assert.equal(h.height,2000);assert.equal(processing.scanDimensions(6000,8000,'high').height,3000);assert.throws(()=>processing.scanDimensions(600,800,'unknown'));
});
test('gerador JPEG PDF tem xref coerente, dimensão/rotação e valida entrada limitada',async()=>{
 const jpeg=new Uint8Array(await fs.readFile(path.resolve(__dirname,'../resources/fixtures/imagem_teste_a.jpg')));const p={width:360,height:480,pixelsW:100,pixelsH:200,rotation:90,jpeg};
 const b=Buffer.from(processing.makeScanPdf([p,p])),s=b.toString('latin1');assert.match(s,/\/Count 2/);assert.match(s,/\/Rotate 90/);assert.match(s,/\/MediaBox \[0 0 360\.00000 480\.00000\]/);assert.ok(s.endsWith('%%EOF\n'));
 const n=Number(s.match(/startxref\n(\d+)/)[1]);assert.equal(s.slice(n,n+4),'xref');let offsets=s.slice(n).split('\n').slice(3,11);for(const [i,row] of offsets.entries())assert.equal(s.slice(Number(row.slice(0,10)),Number(row.slice(0,10))+String(i+1).length+6),(i+1)+' 0 obj');
 for(const bad of [{width:NaN},{rotation:45},{pixelsH:3001},{jpeg:new Uint8Array(20)}])assert.throws(()=>processing.makeScanPdf([{...p,...bad}]));assert.throws(()=>processing.makeScanPdf([]));
});
test('worker derivado valida caixas de recorte e nunca altera a mídia original',async()=>{
 const source=await fs.readFile(path.resolve(__dirname,'../node_modules/pdfjs-dist/build/pdf.worker.mjs'));const out=derive(source);
 assert.match(out,/MarcialReader: invalid crop boxes/);assert.match(out,/MarcialReader: crop outside original view/);assert.match(out,/pageDict.set\("MediaBox", mediaBox\)/);assert.match(out,/pageDict.set\("CropBox", mrCropBox\)/);
});
