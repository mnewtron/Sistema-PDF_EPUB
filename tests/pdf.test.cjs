'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises'),os=require('node:os');
const s=require('../src/modules/pdf/search-model.ts'),m=require('../src/renderer/shell-model.ts');
const {readPdf,createPdfService,MAX_FILE,MAX_TOTAL}=require('../src/main/pdf-service.cjs');
const {assetKey,ORIGIN}=require('../src/main/security.cjs');
const {openStore}=require('../src/main/store.cjs');
const a=path.join(__dirname,'../resources/fixtures/estudo_A.pdf'),b=path.join(__dirname,'../resources/fixtures/estudo_B.pdf');
test('expressão literal, sem interpretação regex',()=>assert.equal(s.matches('a.b aXb A.B','a.b').length,2));
test('busca de expressão ignora quebras e múltiplos espaços',()=>assert.equal(s.matches('termo\n comum TERMO  COMUM','termo comum').length,2));
test('acentuação preservada e caixa ignorada',()=>assert.equal(s.matches('AÇÃO ação acao','ação').length,2));
test('consulta vazia ou muito longa não pesquisada',()=>{assert.equal(s.queryPattern('  '),null);assert.equal(s.queryPattern('a'.repeat(121)),null);});
test('texto da página e snippet',()=>{const t=s.pageText([{str:'a',hasEOL:true},{str:'b'},{str:'c'}]);assert.equal(t,'a\nb c ');assert.equal(s.snippet(t,s.matches(t,'b')[0]),'a b c');});
test('limites de resultados e texto',()=>{assert.equal(s.matches('a'.repeat(2000),'a').length,1000);assert.equal(s.pageText([{str:'x'.repeat(1000010)}]).length,1000000);});
test('abas PDF independentes e limites',()=>{let w=m.addPdfArea(m.newWorkspace(),'A','a',2);w=m.addPdfArea(w,'B','b',10);w=m.updatePdfArea(w,1,{page:7,zoom:520,dark:true});assert.equal(w.areas[0].pdf.page,2);assert.equal(w.areas[0].pdf.zoom,500);assert.equal(w.areas[1].pdf.page,1);assert.equal(w.areas[1].pdf.dark,false);});
test('cinco abas reais e fechamento libera espaço',()=>{let w=m.newWorkspace();for(let i=0;i<6;i++)w=m.addPdfArea(w,'PDF '+i,''+i,1);assert.equal(w.areas.length,5);w=m.closeArea(w,1);assert.equal(m.addPdfArea(w,'Novo','new',2).areas.length,5);});
test('ativos PDF confinados',()=>{assert.equal(assetKey('marcialreader://app/pdf-assets/cmaps/UniJIS-UTF16-H.bcmap'),'pdf-assets/cmaps/UniJIS-UTF16-H.bcmap');assert.equal(assetKey('marcialreader://app/assets/worker-123.mjs'),'assets/worker-123.mjs');assert.equal(assetKey('marcialreader://app/pdf-assets/other/foo.js'),null);assert.equal(assetKey('https://app/assets/worker-123.mjs'),null);});
test('leitura preserva originais e aplica limite',async()=>{const before=await fs.readFile(a);assert.deepEqual(Buffer.from(await readPdf(a,MAX_FILE)),before);await assert.rejects(readPdf(a,10));assert.deepEqual(await fs.readFile(a),before);assert.ok(MAX_TOTAL>MAX_FILE);});
test('rejeita arquivo inválido',async()=>{let dir=await fs.mkdtemp(path.join(os.tmpdir(),'mr-pdf-'));try{let f=path.join(dir,'bad.pdf');await fs.writeFile(f,'inválido!');await assert.rejects(readPdf(f,MAX_FILE));}finally{await fs.rm(dir,{recursive:true,force:true});}});
test('diálogo múltiplo, cancelamento e leases',async()=>{let selected=[a,b],calls=0,last='';const frame={url:ORIGIN},wc={mainFrame:frame},win={webContents:wc,isDestroyed:()=>false},ev={sender:wc,senderFrame:frame};
 const svc=createPdfService({showOpenDialog:async(_w,o)=>{calls++;assert.ok(o.properties.includes('multiSelections'));return {canceled:!selected.length,filePaths:selected};}},()=>win,{getPdfDirectory:()=>last,setPdfDirectory:p=>{last=p;}});
 assert.equal((await svc.open({},5)).ok,false);assert.equal(calls,0);
 const r=await svc.open(ev,2);assert.equal(r.value.files.length,2);assert.equal(last,path.dirname(a));assert.equal((await svc.release(ev,r.value.files[0].id)).ok,true);
 selected=[];assert.equal((await svc.open(ev,5)).value.files.length,0);assert.equal(last,path.dirname(a));
});
test('último diretório persistido separadamente',()=>{const db=openStore(':memory:');try{assert.equal(db.getPdfDirectory(),'');db.setPdfDirectory('C:/Estudos');assert.equal(db.getPdfDirectory(),'C:/Estudos');assert.equal(db.getPreferences(),null);}finally{db.close();}});

const rotation=require('../src/modules/pdf/rotation-model.ts');
test('rotação visual normalizada nos dois sentidos e ciclo completo',()=>{
 for(const a of [0,90,180,270]){assert.equal(rotation.rotateView(rotation.rotateView(a,1),-1),a);let b=a;for(let i=0;i<4;i++)b=rotation.rotateView(b,1);assert.equal(b,a);}
 assert.equal(rotation.rotateView(0,-1),270);assert.equal(rotation.rotateView(270,1),0);
});
test('orientação intrínseca do PDF é combinada com o deslocamento visual',()=>{
 assert.equal(rotation.pageRotation(90,0),90);assert.equal(rotation.pageRotation(90,270),0);assert.equal(rotation.pageRotation(270,180),90);assert.equal(rotation.pageRotation(-90,90),0);
 assert.equal(rotation.normalizeRotation(45),0);assert.equal(rotation.normalizeRotation(NaN),0);assert.equal(rotation.normalizeRotation(Infinity),0);
});
test('rotação por aba preserva página, zoom e tema; reabertura começa na orientação original',()=>{
 let w=m.addPdfArea(m.newWorkspace(),'A','a',3);w=m.addPdfArea(w,'B','b',2);
 w=m.updatePdfArea(w,1,{page:2,zoom:150,dark:true,rotation:270});assert.deepEqual(w.areas[0].pdf,{key:'a',pages:3,page:2,zoom:150,dark:true,rotation:270,fit:'manual',layout:'continuous'});assert.equal(w.areas[1].pdf.rotation,0);
 w=m.updatePdfArea(w,1,{rotation:45});assert.equal(w.areas[0].pdf.rotation,270);
 w=m.updatePdfArea(w,1,{rotation:0});assert.equal(w.areas[0].pdf.page,2);assert.equal(w.areas[0].pdf.zoom,150);
 w=m.closeArea(w,1);w=m.addPdfArea(w,'A','new',3);assert.equal(w.areas.at(-1).pdf.rotation,0);
});

const view=require('../src/modules/pdf/view-model.ts');
test('ajuste à largura e à página inteira preserva proporção e respeita orientação',()=>{
 assert.equal(view.readingScale('width',100,400,600,800,400),2);
 assert.equal(view.readingScale('page',100,400,600,800,300),.5);
 assert.equal(view.readingScale('page',100,600,400,300,800),.5);
 assert.equal(view.readingScale('manual',125,400,600,1,1),1.25);
 assert.equal(view.readingScale('page',110,400,600,0,0),1.1);
 assert.equal(view.readingScale('width',110,10,10,10000,400),5);
});
test('limites da renderização automática mantêm 20 milhões de pixels e 10000 por lado',()=>{
 for(const [w,h] of [[500,500],[10000,20000],[1,30000]]){const z=view.boundedScale(5,w,h);assert.ok(w*z<=10000.0001&&h*z<=10000.0001&&w*h*z*z<=20000000.001);}
});
test('ajuste automático independente por aba; zoom manual desativa o ajuste',()=>{
 let w=m.addPdfArea(m.newWorkspace(),'A','a',3);w=m.addPdfArea(w,'B','b',2);
 w=m.updatePdfArea(w,1,{fit:'width'});assert.equal(w.areas[0].pdf.fit,'width');assert.equal(w.areas[1].pdf.fit,'page');
 w=m.updatePdfArea(w,1,{page:2,rotation:90});assert.equal(w.areas[0].pdf.fit,'width');
 w=m.updatePdfArea(w,1,{fit:'invalid'});assert.equal(w.areas[0].pdf.fit,'width');
 w=m.updatePdfArea(w,1,{zoom:150});assert.equal(w.areas[0].pdf.fit,'manual');assert.equal(w.areas[0].pdf.zoom,150);
});
test('miniaturas agrupam no máximo 20 páginas e alcançam o fim do documento',()=>{
 for(const [page,total,start,length] of [[1,1,1,1],[20,45,1,20],[21,45,21,20],[45,45,41,5],[1000,1000,981,20]]){assert.equal(view.batchStart(page,total),start);const nums=view.batchPages(start,total);assert.equal(nums.length,length);assert.equal(nums[0],start);assert.ok(nums.at(-1)<=total);}
});

test('duas páginas em pares, sem duplicar ou perder a última página ímpar',()=>{
 assert.deepEqual(view.spreadPages(1,5),[1,2]);assert.deepEqual(view.spreadPages(2,5),[1,2]);assert.deepEqual(view.spreadPages(4,5),[3,4]);assert.deepEqual(view.spreadPages(5,5),[5]);assert.deepEqual(view.spreadPages(1,1),[1]);
 assert.equal(view.nextViewPage(2,5,'spread',1),3);assert.equal(view.nextViewPage(4,5,'spread',1),5);assert.equal(view.nextViewPage(5,5,'spread',-1),3);
});
test('rolagem virtual localiza páginas com tamanhos variados e limita canvases',()=>{
 const offsets=view.rowOffsets(1000,600,new Map([[1,1000],[3,200]]));assert.equal(offsets[1],1000);assert.equal(offsets[3],1800);assert.equal(view.pageAt(offsets,0),1);assert.equal(view.pageAt(offsets,1000),2);assert.equal(view.pageAt(offsets,1799),3);assert.equal(view.pageAt(offsets,offsets[1000]),1000);
 for(const top of [0,20000,offsets[999]]){const pages=view.visiblePages(offsets,top,2000);assert.ok(pages.length<=8);assert.ok(pages[0]>=1&&pages.at(-1)<=1000);}
});
test('modo de leitura independente por aba e limite seguro para documentos enormes',()=>{
 let w=m.addPdfArea(m.newWorkspace(),'A','a',3);w=m.addPdfArea(w,'B','b',10001);
 w=m.updatePdfArea(w,1,{layout:'continuous'});assert.equal(w.areas[0].pdf.layout,'continuous');assert.equal(w.areas[1].pdf.layout,'single');w=m.updatePdfArea(w,2,{layout:'continuous'});assert.equal(w.areas[1].pdf.layout,'single');
 w=m.updatePdfArea(w,1,{page:2,rotation:90,fit:'page'});assert.equal(w.areas[0].pdf.layout,'continuous');w=m.updatePdfArea(w,1,{layout:'spread'});assert.equal(w.areas[0].pdf.page,2);
});

test('busca avançada distingue caixa e palavras inteiras Unicode',()=>{
 const o={...s.DEFAULT_SEARCH,caseSensitive:true,wholeWord:true};
 assert.deepEqual(s.matches('ação AÇÃO reação ações ação2 ação.','ação',1000,o),[{start:0,end:4},{start:29,end:33}]);
});
test('ignorar acentos inclui formas maiúsculas e precompostas',()=>{
 const o={...s.DEFAULT_SEARCH,ignoreAccents:true};
 assert.equal(s.matches('AÇÃO ação acao reação','acao',1000,o).length,4);
 assert.equal(s.matches('AÇÃO ação acao reação','acao',1000,{...o,caseSensitive:true,wholeWord:true}).length,2);
});
test('índices preservam marcas combinantes e pares substitutos',()=>{
 const t='🥋 ação ação',o={...s.DEFAULT_SEARCH,ignoreAccents:true};
 const ranges=s.matches(t,'acao',1000,o);
 assert.deepEqual(ranges.map(r=>t.slice(r.start,r.end)),['ação','ação']);
});
test('índice de PDF preserva offsets, itens vazios e quebras',()=>{
 const x=s.pageIndex([{str:'termo',hasEOL:true},{},{str:''},{str:'comum'}]);
 assert.equal(x.text,'termo\n comum ');
 assert.deepEqual(x.segments,[{index:0,start:0,end:5},{index:2,start:7,end:12}]);
 assert.deepEqual(s.matches(x.text,'termo comum'),[{start:0,end:12}]);
});
test('limite da página informa truncamento',()=>{
 assert.equal(s.pageIndex([{str:'x'.repeat(s.MAX_PAGE_TEXT+1)}]).truncated,true);
 assert.equal(s.pageIndex([{str:'a'}]).truncated,false);
 assert.deepEqual(s.matches('aaa','a',0),[]);
});
test('navegação por ocorrência atravessa páginas e documentos',()=>{
 const hits=[{id:1,key:'a',title:'A',page:2,count:2,snippet:'x'},{id:2,key:'b',title:'B',page:1,count:3,snippet:'x'}];
 assert.deepEqual(s.occurrenceAt(hits,1),{hit:hits[0],row:0,index:1});
 assert.deepEqual(s.occurrenceAt(hits,2),{hit:hits[1],row:1,index:0});
 assert.equal(s.occurrenceAt(hits,5),null);assert.equal(s.occurrenceAt(hits,-1),null);
});

const pm=require('../src/modules/pdf/print-model.ts'),pp=require('../src/main/pdf-print.cjs');
test('impressão: seleção de todas, atual, intervalos únicos em ordem de documento',()=>{
 assert.deepEqual(pm.printPages('all',3,2,''),[1,2,3]);assert.deepEqual(pm.printPages('current',1000,57,''),[57]);
 assert.deepEqual(pm.printPages('range',10,1,'5, 1-3, 3, 7-8'),[1,2,3,5,7,8]);
});
test('impressão: intervalo inválido e limites de lote sem enumerar ranges enormes',()=>{
 for(const x of ['','0','3-1','2,','3.5','1-99999999','1;2','1-26','-1','1,100000001'])assert.throws(()=>pm.printPages('range',100,1,x),undefined,x);
 assert.throws(()=>pm.printPages('all',26,1,''));assert.throws(()=>pm.printPages('current',10,11,''));assert.equal(pm.printPages('range',100,1,'2-26').length,25);
});
test('impressão: permissões PDF bloqueiam impressão ou reduzem qualidade',()=>{
 assert.equal(pm.printQuality(null),'normal');assert.equal(pm.printQuality(new Set([4,2048])),'normal');assert.equal(pm.printQuality(new Set([4])),'low');assert.equal(pm.printQuality(new Set()),'blocked');assert.equal(pm.printQuality(new Set([2048])),'blocked');
});
test('impressão: dimensões e escala A4/Carta, retrato/paisagem, baixa resolução',()=>{
 for(const paper of ['A4','Letter'])for(const orientation of ['portrait','landscape']){
  assert.deepEqual(pm.paperSize(paper,orientation),pp.paperSize(paper,orientation));
  const [w,h]=pm.paperSize(paper,orientation),scale=pm.printScale(612,792,paper,orientation,'normal');
  assert.ok(612*scale<=(w-20)/25.4*150+.0001&&792*scale<=(h-21)/25.4*150+.0001);
  assert.ok(pm.printScale(612,792,paper,orientation,'low')<scale);
 }
 assert.ok(pm.printScale(100000,100000,'A4','portrait','normal')*100000<=4096);
 assert.throws(()=>pm.printScale(0,1,'A4','portrait','normal'));
 assert.equal(pm.MAX_PRINT_PAGES,pp.MAX_PAGES);assert.equal(pm.MAX_PRINT_PIXELS,pp.MAX_PIXELS);assert.equal(pm.MAX_PRINT_BYTES,pp.MAX_BYTES);
});
const printPng=(w=2,h=2)=>{const b=Buffer.alloc(33);Buffer.from([137,80,78,71,13,10,26,10]).copy(b);b.writeUInt32BE(13,8);b.write('IHDR',12);b.writeUInt32BE(w,16);b.writeUInt32BE(h,20);return b;};
const printPayload=(pages=[printPng()])=>({paper:'A4',orientation:'portrait',pages});
test('impressão: IPC rejeita tipo, dimensões, opções e limites de payload',()=>{
 assert.equal(pp.validateJob(printPayload()).pages.length,1);
 for(const payload of [{...printPayload(),paper:'A4<script>'},{...printPayload(),path:'C:/secret'},{...printPayload(),orientation:'x'},printPayload([]),printPayload(['file:///a']),printPayload([Buffer.alloc(33)]),printPayload([printPng(90000,1)]),printPayload(Array(26).fill(printPng())),printPayload(Array(16).fill(printPng(2000,2000)))])assert.throws(()=>pp.validateJob(payload));
});
test('impressão: HTML usa apenas caminhos fixos de imagens e geometria validada',()=>{
 const html=pp.printHtml(pp.validateJob({...printPayload([printPng(),printPng()]),orientation:'landscape'}));
 assert.match(html,/@page\{size:297mm 210mm/);assert.equal((html.match(/class="sheet"/g)||[]).length,2);assert.match(html,/default-src 'none'/);assert.doesNotMatch(html,/<script|file:\/\//);
});
test('impressão: serviço exige renderer e lease autorizados, serializa jobs e retorna cancelamento',async()=>{
 const frame={url:ORIGIN},wc={mainFrame:frame},win={webContents:wc,isDestroyed:()=>false},ev={sender:wc,senderFrame:frame};
 let open=true,calls=0,end;
 const service=pp.createPrintService({getWindow:()=>win,hasPdf:id=>id==='fixture'&&open,submit:async(_job,still)=>{calls++;assert.equal(still(),true);return new Promise(r=>{end=()=>r({canceled:!still()});});}});
 assert.equal((await service({},'fixture',printPayload())).ok,false);
 assert.equal((await service(ev,'closed',printPayload())).ok,false);
 assert.equal((await service(ev,'fixture',printPayload([]))).ok,false);
 const pending=service(ev,'fixture',printPayload());assert.equal((await service(ev,'fixture',printPayload())).ok,false);open=false;end();assert.deepEqual(await pending,{ok:true,value:{canceled:true,pages:1}});assert.equal(calls,1);
});
