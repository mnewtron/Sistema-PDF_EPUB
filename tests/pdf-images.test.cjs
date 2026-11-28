'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {pngInfo,jpegInfo,validateJob,makeImagePdf,readImage,createImagePdfService}=require('../src/main/pdf-images.cjs'),{ORIGIN}=require('../src/main/security.cjs');
const a=path.resolve(__dirname,'../resources/fixtures/imagem_teste_a.jpg'),b=path.resolve(__dirname,'../resources/fixtures/imagem_teste_b.png'),jpeg=fs.readFileSync(a),png=fs.readFileSync(b);
const opts={paper:'A4',orientation:'portrait',margin:10,images:[jpeg]};
function fixture(t){const d=fs.mkdtempSync(path.join(os.tmpdir(),'mr-images-'));t.after(()=>fs.rmSync(d,{recursive:true,force:true}));return d;}
function event(){const frame={url:ORIGIN},wc={mainFrame:frame},win={webContents:wc,isDestroyed:()=>false};return {win,ev:{sender:wc,senderFrame:frame}};}
test('JPG e PNG: dimensões e assinatura antes da decodificação',()=>{assert.deepEqual(jpegInfo(jpeg),{width:320,height:180,mime:'image/jpeg'});assert.deepEqual(pngInfo(png),{width:180,height:320,mime:'image/png'});});
test('rejeita assinatura, dimensões, tamanho de segmento e JPEG sem EOI',()=>{
 const oversized=Buffer.from(png);oversized.writeUInt32BE(99999,16);
 for(const x of [Buffer.alloc(100),jpeg,oversized,png.subarray(0,15)])assert.throws(()=>pngInfo(x));
 const broken=Buffer.from(jpeg);broken.writeUInt16BE(65535,4);
 for(const x of [Buffer.alloc(100),png,broken,jpeg.subarray(0,-2)])assert.throws(()=>jpegInfo(x));
});
test('DTO estrito: sem caminho nem dados arbitrários, papel, margem e quantidade limitados',()=>{
 for(const x of [null,{}, {...opts,images:[]},{...opts,images:Array(201).fill(jpeg)},{...opts,margin:50},{...opts,paper:'B0'},{...opts,orientation:'auto'},{...opts,images:[png]},{...opts,images:[new Uint8Array(10*1048576+1)]},{...opts,path:'x.pdf'}])assert.throws(()=>validateJob(x));
 assert.equal(validateJob({...opts,images:Array(200).fill(jpeg)}).images.length,200);
});
test('PDF binário: dois objetos imagem e páginas, xref em offsets reais e streams preservados',()=>{
 const data=makeImagePdf({...opts,images:[jpeg,jpeg]}),s=data.toString('latin1');
 assert.match(s,/\/Count 2\b/);assert.equal((s.match(/\/Subtype \/Image/g)||[]).length,2);
 assert.equal((s.match(/\/Filter \/DCTDecode/g)||[]).length,2);
 assert.ok(data.includes(jpeg));const x=Number(s.match(/startxref\n(\d+)/)[1]);
 assert.equal(s.slice(x,x+4),'xref');const rows=s.slice(x).split('\n');assert.equal(rows[1],'0 9');
 for(let i=1;i<9;i++)assert.ok(s.slice(Number(rows[2+i].slice(0,10))).startsWith(i+' 0 obj'));
});
test('formatos e orientação; imagem mantém proporção e fica centralizada dentro da margem',()=>{
 for(const paper of ['A4','A5','Letter','Legal'])for(const orientation of ['portrait','landscape'])for(const margin of [0,10,20]){
  const s=makeImagePdf({...opts,paper,orientation,margin}).toString('latin1');
  const [,w,h]=s.match(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/).map(Number);
  const [,iw,ih,x,y]=s.match(/\n([\d.]+) 0 0 ([\d.]+) ([\d.]+) ([\d.]+) cm/).map(Number);
  assert.equal(w>h,orientation==='landscape');assert.ok(Math.abs(iw/ih-320/180)<0.0001);
  assert.ok(Math.abs(x*2+iw-w)<0.001&&Math.abs(y*2+ih-h)<0.001);assert.ok(x>=margin*72/25.4-0.001&&y>=margin*72/25.4-0.001);
 }
});
test('identidade nova em conversões idênticas',()=>assert.notDeepEqual(makeImagePdf(opts),makeImagePdf(opts)));
test('leitura local limitada, detecta assinatura apesar de extensão divergente e rejeita inexistentes',async t=>{
 const d=fixture(t),bad=path.join(d,'falso.png');fs.writeFileSync(bad,jpeg);
 assert.equal((await readImage(a,10000)).name,'imagem_teste_a.jpg');assert.equal((await readImage(b,10000)).mime,'image/png');
 await assert.rejects(readImage(a,10));assert.equal((await readImage(bad,10000)).mime,'image/jpeg');await assert.rejects(readImage(path.join(d,'x.png'),10000));await assert.rejects(readImage('relative.png',10000));
});
test('IPC seleção exige origem principal, nenhum caminho, e preserva cancelamento',async()=>{
 const {win,ev}=event();let calls=0,result={canceled:true};
 const service=createImagePdfService({getWindow:()=>win,dialog:{showOpenDialog:async()=>{calls++;return result;}}});
 assert.equal((await service.choose({},a)).ok,false);assert.equal((await service.choose(ev,a)).ok,false);assert.equal(calls,0);
 assert.equal((await service.choose(ev)).value.canceled,true);
 result={canceled:false,filePaths:[a,b]};const r=await service.choose(ev);assert.equal(r.ok,true);assert.equal(r.value.files.length,2);assert.equal('bytes' in r.value.files[0],false);assert.equal('path' in r.value.files[0],false);
 const grant=r.value.grant;
 assert.equal((await service.read(ev,'wrong',0)).ok,false);
 assert.equal((await service.read(ev,grant,1)).ok,false);
 assert.equal((await service.read({},grant,0)).ok,false);
 assert.deepEqual(Buffer.from((await service.read(ev,grant,0)).value.bytes),jpeg);
 assert.equal((await service.read(ev,grant,0)).ok,false);
 assert.deepEqual(Buffer.from((await service.read(ev,grant,1)).value.bytes),png);
 assert.equal((await service.read(ev,grant,2)).ok,false);
 result={canceled:false,filePaths:Array(201).fill(a)};assert.equal((await service.choose(ev)).ok,false);
});
test('IPC salva de forma exclusiva, recusa caminhos do renderer, preserva originais e cancelamento',async t=>{
 const d=fixture(t),out=path.join(d,'output.pdf'),{win,ev}=event();let cancelled=true,calls=0;
 const service=createImagePdfService({getWindow:()=>win,dialog:{showSaveDialog:async()=>{calls++;return {canceled:cancelled,filePath:out};}}});
 assert.equal((await service.save(ev,opts,out)).ok,false);assert.equal((await service.save({},opts)).ok,false);assert.equal(calls,0);
 assert.equal((await service.save(ev,opts)).value.canceled,true);assert.equal(fs.existsSync(out),false);
 cancelled=false;assert.equal((await service.save(ev,opts)).value.pages,1);const data=fs.readFileSync(out);
 assert.equal((await service.save(ev,opts)).ok,false);assert.deepEqual(fs.readFileSync(out),data);assert.deepEqual(fs.readFileSync(a),jpeg);assert.deepEqual(fs.readFileSync(b),png);assert.deepEqual(fs.readdirSync(d),['output.pdf']);
});
test('operações simultâneas bloqueadas e origem revalidada após diálogo',async t=>{
 const d=fixture(t),out=path.join(d,'output.pdf'),{win,ev}=event();let finish;
 const service=createImagePdfService({getWindow:()=>win,dialog:{showSaveDialog:()=>new Promise(resolve=>{finish=resolve;})}});
 const run=service.save(ev,opts);assert.equal((await service.choose(ev)).ok,false);assert.equal((await service.save(ev,opts)).ok,false);
 win.webContents.mainFrame={url:ORIGIN};finish({canceled:false,filePath:out});assert.equal((await run).ok,false);assert.equal(fs.existsSync(out),false);
});

test('JPEG com dados posteriores ao EOI é aceito como origem, mas não como JPEG de saída',()=>{
 const tail=Buffer.concat([jpeg,Buffer.from('trailing data')]);assert.equal(jpegInfo(tail).width,320);assert.throws(()=>jpegInfo(tail,true),/marcador final/);
});
test('JPEG progressivo CMYK de quatro componentes é aceito como origem',()=>{
 const fixture=fs.readFileSync(path.resolve(__dirname,'../resources/fixtures/imagem_teste_cmyk.jpg'));
 assert.deepEqual(jpegInfo(fixture),{width:320,height:180,mime:'image/jpeg'});assert.throws(()=>jpegInfo(fixture,true));
});
test('imagem de 20 MP válida é aceita; limite real de 64 MP identificado',async()=>{
 const fixture=path.resolve(__dirname,'../resources/fixtures/imagem_teste_20mp.jpg');
 assert.equal((await readImage(fixture)).width,5000);
 const big=Buffer.from(png);big.writeUInt32BE(10000,16);big.writeUInt32BE(10000,20);
 assert.throws(()=>pngInfo(big),/64 megapixels/);
});
test('imagem com mais de 10 MiB é aceita, e 100 MiB permanece limite por imagem',async t=>{
 const d=fixture(t),file=path.join(d,'grande.jpeg');
 fs.writeFileSync(file,Buffer.concat([jpeg,Buffer.alloc(11*1048576)]));assert.equal((await readImage(file)).bytes.length,11*1048576+jpeg.length);
 fs.truncateSync(file,100*1048576+1);await assert.rejects(readImage(file),/100 MiB/);
});
test('seleção de mais de 20 imagens transmite somente nomes e permite leitura sequencial',async()=>{
 const {win,ev}=event(),service=createImagePdfService({getWindow:()=>win,dialog:{showOpenDialog:async()=>({canceled:false,filePaths:Array(25).fill(a)})}});
 const r=await service.choose(ev);assert.equal(r.value.files.length,25);assert.ok(r.value.files.every(x=>Object.keys(x).join(',')==='name'));
 for(let i=0;i<25;i++)assert.deepEqual(Buffer.from((await service.read(ev,r.value.grant,i)).value.bytes),jpeg);
 assert.equal((await service.read(ev,r.value.grant,25)).ok,false);
});
test('cancelamento/revogação e erro preciso invalidam permissões de leitura',async t=>{
 const d=fixture(t),file=path.join(d,'invalid.jpeg');fs.writeFileSync(file,Buffer.alloc(32));
 const {win,ev}=event();let filePaths=[a,b];const service=createImagePdfService({getWindow:()=>win,dialog:{showOpenDialog:async()=>({canceled:false,filePaths})}});
 const r=await service.choose(ev);assert.equal(service.release(ev,r.value.grant).ok,true);assert.equal((await service.read(ev,r.value.grant,0)).ok,false);
 filePaths=[file];const invalid=await service.choose(ev);const x=await service.read(ev,invalid.value.grant,0);
 assert.equal(x.ok,false);assert.match(x.error,/Conteúdo não é JPEG nem PNG/);assert.equal((await service.read(ev,invalid.value.grant,0)).ok,false);
});
test('PDF aceita mais de 20 páginas e mantém quantidade correta',()=>{
 const pdf=makeImagePdf({...opts,images:Array(25).fill(jpeg)}).toString('latin1');assert.match(pdf,/\/Count 25\b/);
});
