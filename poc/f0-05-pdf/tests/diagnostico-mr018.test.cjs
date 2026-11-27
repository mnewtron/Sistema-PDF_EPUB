const {test}=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const fs=require('node:fs');const os=require('node:os');const path=require('node:path');
const {install}=require('../electron/diagnostico-mr018.cjs');
test('registra eventos sem vazar caminhos ou mensagens privadas',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mr018-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const app=new EventEmitter(),wc=new EventEmitter();wc.id=7;
 const trace=install(app,dir);app.emit('web-contents-created',{},wc);
 trace('arquivo_tamanho',{bytes:123});wc.emit('unresponsive');wc.emit('responsive');
 wc.emit('console-message',{}, {level:'error',message:'TypeError arquivo secreto.pdf'});
 app.emit('render-process-gone',{},wc,{reason:'oom',exitCode:9});
 app.emit('child-process-gone',{}, {type:'GPU',reason:'crashed',exitCode:1});
 app.emit('will-quit');
 const raw=fs.readFileSync(path.join(dir,fs.readdirSync(dir)[0]),'utf8');
 const rows=raw.trim().split('\n').map(JSON.parse);
 assert.equal(rows.find(r=>r.event==='renderer_gone').reason,'oom');
 assert.equal(rows.find(r=>r.event==='child_gone').type,'GPU');
 assert.equal(rows.find(r=>r.event==='console_aviso').kind,'TypeError');
 assert.ok(!raw.includes('secreto.pdf'));assert.ok(rows.some(r=>r.event==='unresponsive'));
});
test('falha de criacao do log nao impede funcionamento',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mr018-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const file=path.join(dir,'file');fs.writeFileSync(file,'x');
 assert.doesNotThrow(()=>install(new EventEmitter(),file)('evento'));
});

test('captura assinatura moderna no primeiro argumento e assinatura legada',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mr018-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const app=new EventEmitter(),wc=new EventEmitter();wc.id=1;
 install(app,dir);app.emit('web-contents-created',{},wc);
 wc.emit('console-message',{level:'error',message:'NotFoundError: segredo.pdf',lineNumber:23},3);
 wc.emit('console-message',{},3,'Minified React error #185',42);
 const raw=fs.readFileSync(path.join(dir,fs.readdirSync(dir)[0]),'utf8');
 const rows=raw.trim().split('\n').map(JSON.parse).filter(r=>r.event==='console_aviso');
 assert.equal(rows[0].kind,'NotFoundError');assert.equal(rows[0].linha,23);assert.equal(rows[1].react,185);assert.equal(rows[1].linha,42);assert.ok(!raw.includes('segredo.pdf'));
});
test('detalhe de mensagem somente com consentimento explicito por variavel',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mr018-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const old=process.env.MR018_DETALHES;process.env.MR018_DETALHES='1';t.after(()=>{if(old===undefined)delete process.env.MR018_DETALHES;else process.env.MR018_DETALHES=old;});
 const app=new EventEmitter(),wc=new EventEmitter();wc.id=1;install(app,dir);app.emit('web-contents-created',{},wc);
 wc.emit('console-message',{level:'error',message:'erro de teste'});
 const rows=fs.readFileSync(path.join(dir,fs.readdirSync(dir)[0]),'utf8').trim().split('\n').map(JSON.parse);
 assert.equal(rows.find(r=>r.event==='console_aviso').mensagem,'erro de teste');
});
