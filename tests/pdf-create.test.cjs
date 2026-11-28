'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {blankPdf,validateOptions,writeBlankPdf,createPdfCreator}=require('../src/main/pdf-create.cjs'),{ORIGIN}=require('../src/main/security.cjs');
const options={paper:'A4',orientation:'portrait',pages:3};
function fixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mr-create-test-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir;}
function event(){const frame={url:ORIGIN},wc={mainFrame:frame},win={webContents:wc,isDestroyed:()=>false};return {win,ev:{sender:wc,senderFrame:frame}};}
test('PDF novo possui árvore de páginas, conteúdo vazio e xref correto',()=>{
 const b=blankPdf(options),s=b.toString('ascii');
 assert.ok(s.startsWith('%PDF-1.4'));assert.match(s,/\/Count 3\b/);assert.equal((s.match(/\/Type \/Page\b/g)||[]).length,3);
 assert.match(s,/\/MediaBox \[0 0 595.28 841.89\]/);assert.match(s,/\/Length 0 >>\nstream\nendstream/);
 const x=Number(s.match(/startxref\n(\d+)/)[1]);assert.equal(s.slice(x,x+4),'xref');
 const rows=s.slice(x).split('\n');assert.equal(rows[1],'0 7');for(let i=1;i<7;i++){const offset=Number(rows[3+i-1].slice(0,10));assert.ok(s.slice(offset).startsWith(i+' 0 obj'));}
});
test('quatro papéis e duas orientações com dimensões e limites corretos',()=>{
 for(const [paper,wh] of Object.entries({A4:[595.28,841.89],A5:[419.53,595.28],Letter:[612,792],Legal:[612,1008]})){
  for(const orientation of ['portrait','landscape']){
   const [w,h]=orientation==='portrait'?wh:[...wh].reverse();
   const s=blankPdf({paper,orientation,pages:1}).toString('ascii');assert.ok(s.includes('/MediaBox [0 0 '+w+' '+h+']'));}
 }
 assert.equal((blankPdf({...options,pages:200}).toString().match(/\/Type \/Page\b/g)||[]).length,200);
});
test('opções inválidas e chaves extras rejeitadas antes de salvar',()=>{
 for(const x of [null,[],{}, {...options,pages:0},{...options,pages:201},{...options,pages:1.5},{...options,pages:'3'},{...options,pages:Infinity},{...options,paper:'constructor'},{...options,paper:['A4']},{...options,orientation:'90'},{...options,path:'arquivo.pdf'},{...options,bytes:new Uint8Array(10)}])assert.throws(()=>validateOptions(x));
});
test('salvamento exclusivo, preserva arquivos existentes, valida extensão e caminho',t=>{
 const dir=fixture(t),out=path.join(dir,'new.pdf');assert.equal(writeBlankPdf(out,options),fs.statSync(out).size);
 const original=fs.readFileSync(out);assert.throws(()=>writeBlankPdf(out,{...options,pages:5}));assert.deepEqual(fs.readFileSync(out),original);
 assert.throws(()=>writeBlankPdf(path.join(dir,'invalid.txt'),options));assert.throws(()=>writeBlankPdf('relative.pdf',options));
 assert.deepEqual(fs.readdirSync(dir),['new.pdf']);
});
test('IPC autoriza apenas origem principal e exatamente um DTO; cancelamento sem gravação',async t=>{
 const dir=fixture(t),out=path.join(dir,'new.pdf'),{win,ev}=event();let calls=0,canceled=true;
 const service=createPdfCreator({getWindow:()=>win,dialog:{showSaveDialog:async()=>{calls++;return {canceled,filePath:out};}}});
 assert.equal((await service({},options)).ok,false);assert.equal((await service(ev,options,out)).ok,false);assert.equal((await service(ev,{...options,pages:0})).ok,false);assert.equal(calls,0);
 assert.equal((await service(ev,options)).value.canceled,true);assert.equal(fs.existsSync(out),false);
 canceled=false;assert.equal((await service(ev,options)).value.pages,3);assert.equal((await service(ev,options)).ok,false);assert.ok(fs.existsSync(out));
});
test('IPC rejeita criação concorrente e revalida autorização após diálogo',async t=>{
 const dir=fixture(t),out=path.join(dir,'new.pdf'),{win,ev}=event();let finish;
 const service=createPdfCreator({getWindow:()=>win,dialog:{showSaveDialog:()=>new Promise(resolve=>{finish=resolve;})}});
 const first=service(ev,options);assert.equal((await service(ev,options)).ok,false);
 win.webContents.mainFrame={url:ORIGIN};finish({canceled:false,filePath:out});assert.equal((await first).ok,false);assert.equal(fs.existsSync(out),false);
});

test('dois documentos vazios iguais têm identidades distintas para não compartilhar anotações',()=>{const a=blankPdf(options),b=blankPdf(options);assert.match(a.toString('ascii'),/\/ID \[<[0-9a-f]{32}> <[0-9a-f]{32}>\]/);assert.notDeepEqual(a,b);});
