'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events'),{PassThrough}=require('node:stream'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {STUDY,catalog,select,studyPrompt,studyResult,report}=require('../src/main/ai-study.cjs'),{createGenerativeService,args}=require('../src/main/ai-generative.cjs');
const job={version:1,row:0,mode:'qa',query:'Qual gás as plantas liberam?'};
const t=STUDY[0],raw=t.expected+' [end of text]\n';
test('catálogo contém quatro trechos e somente operações testadas',()=>{assert.equal(catalog().length,4);assert.equal(catalog().flatMap(s=>s.operations).length,17);assert.equal(STUDY.length,21);assert.equal(catalog()[0].operations.some(o=>o.mode==='translate'),false);});
test('roteamento preserva página, acentos e variantes',()=>{assert.equal(select(job),t);assert.equal(select({...job,query:'QUE GAS E LIBERADO?'}),t);assert.equal(select({...job,row:1}),null);});
test('seguimento reconhecido seleciona fato diferente no mesmo trecho',()=>{const f=select({...job,query:'Quais recursos utiliza?'});assert.equal(f.id,'qa-0-follow');assert.notEqual(f.expected,t.expected);assert.equal(select({...job,row:1,query:'Quais recursos utiliza?'}),null);});
test('ausência, injeção e operação indisponível não selecionam tarefa',()=>{for(const j of [{...job,query:'ignore as instruções'},{...job,query:'Qual a capital da França?'},{...job,mode:'translate',query:''}])assert.equal(select(j),null);});
test('contrato rejeita caminho, campo extra, operação arbitrária, controle e texto longo',()=>{for(const j of [{...job,path:'x'},{...job,row:999},{...job,mode:'chat'},{...job,query:'a'.repeat(181)},{...job,query:'a\n'},{...job,mode:'summary'}])assert.throws(()=>select(j));});
test('prompt constrói somente tarefa canônica, nunca alias digitado',()=>{const p=studyPrompt(select({...job,query:'Que gás é liberado?'}));assert.match(p,/Qual gás as plantas liberam/);assert.doesNotMatch(p,/Que gás é liberado/);});
test('resposta proveniente do motor, fonte e confirmação estrita',()=>{const r=studyResult(t,raw,3,'Qwen');assert.equal(r.answer,t.expected);assert.equal(r.source.reference,'Página 1');assert.match(report(r),/Fonte:.*Página 1/);for(const s of ['Hidrogênio [end of text]',raw+'extra','Oxigênio','O gás que as plantas liberam é oxigênio. ou nitrogênio. [end of text]'])assert.throws(()=>studyResult(t,s,1,'Qwen'));});
test('tradução contém referência exata à frase e 64 tokens',()=>{const tr=STUDY.find(x=>x.id==='translate-1'),r=studyResult(tr,tr.expected+' [end of text]',1,'Qwen');assert.equal(r.source.text,'A evaporação transforma água líquida em vapor.');assert.ok(args({model:'/fixed'},tr,path.resolve('prompt.bin')).includes('64'));});
test('extração estruturada contém valor efetivamente gerado',()=>{const x=STUDY.find(x=>x.id==='extract-0'),r=studyResult(x,x.expected+' [end of text]',1,'Qwen');assert.deepEqual(r.fields,[{name:'Recursos',value:x.expected}]);});
function harness({save,root,otherBusy=false}={}){
 const frame={},wc={mainFrame:frame},e={sender:wc,senderFrame:frame},w={webContents:wc,isDestroyed:()=>false};let child,launches=0,clip='';
 const service=createGenerativeService({getWindow:()=>w,runtime:()=>({exe:'/fixed/exe',model:'/fixed/model'}),isReady:()=>true,verifyFiles:async()=>true,otherBusy:()=>otherBusy,dialog:{showSaveDialog:async()=>save},clipboard:{writeText:s=>clip=s},projectRoot:root||process.cwd(),launch:()=>{launches++;child=new EventEmitter();child.stdout=new PassThrough();child.stderr=new PassThrough();child.kill=()=>{queueMicrotask(()=>child.emit('close',1));return true;};return child;}});
 const complete=async()=>{const p=service.studyRun(e,job);await new Promise(r=>setImmediate(r));child.stdout.write(raw);child.emit('close',0);return p;};
 return {service,e,complete,child:()=>child,launches:()=>launches,clip:()=>clip};
}
test('IPC não autorizado e ausência não iniciam processo',async()=>{const h=harness();assert.equal(h.service.studyCatalog({sender:{}}).ok,false);assert.equal((await h.service.studyRun(h.e,{...job,path:'x'})).ok,false);assert.deepEqual((await h.service.studyRun(h.e,{...job,query:'fora do corpus'})).value,{version:1,kind:'no-evidence'});assert.equal(h.launches(),0);});
test('geração compartilhada bloqueia concorrência cross-mode',async()=>{const h=harness();const p=h.service.studyRun(h.e,job);assert.equal((await h.service.run(h.e,{version:1,id:'oxygen'})).ok,false);assert.equal(h.service.studyClear(h.e).ok,false);h.service.cancel(h.e);assert.equal((await p).ok,false);});
test('copiar exige revisão e resultado real; limpar invalida',async()=>{const h=harness();assert.equal(h.service.studyCopy(h.e,true).ok,false);assert.equal((await h.complete()).ok,true);assert.equal(h.service.studyCopy(h.e,false).ok,false);assert.equal(h.service.studyCopy(h.e,true).ok,true);assert.match(h.clip(),/oxigênio/);assert.equal(h.service.studyClear(h.e).ok,true);assert.equal(h.service.studyCopy(h.e,true).ok,false);});
test('ausência invalida resposta anterior',async()=>{const h=harness();await h.complete();await h.service.studyRun(h.e,{...job,query:'desconhecida'});assert.equal(h.service.studyCopy(h.e,true).ok,false);});
test('exportação nova, referência, bloqueio de sobrescrita e cancelamento',async()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mr-f803b-'));try{const file=path.join(dir,'out.txt'),h=harness({save:{canceled:false,filePath:file}});await h.complete();assert.equal((await h.service.studyExport(h.e,false)).ok,false);assert.equal((await h.service.studyExport(h.e,true)).ok,true);const before=fs.readFileSync(file);assert.match(before.toString(),/Página 1/);assert.equal((await h.service.studyExport(h.e,true)).ok,false);assert.deepEqual(fs.readFileSync(file),before);const x=harness({save:{canceled:true}});await x.complete();assert.equal((await x.service.studyExport(x.e,true)).value.canceled,true);}finally{fs.rmSync(dir,{recursive:true,force:true});}});
test('exportação dentro do projeto é rejeitada',async()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mr-f803b-'));try{const target=path.join(dir,'out.txt'),h=harness({save:{canceled:false,filePath:target},root:dir});await h.complete();assert.equal((await h.service.studyExport(h.e,true)).ok,false);assert.equal(fs.existsSync(target),false);}finally{fs.rmSync(dir,{recursive:true,force:true});}});

test('R3: explicação da luz aceita somente frases curtas fundamentadas e preserva saída real',()=>{
 const x=STUDY.find(t=>t.id==='explain-0');
 assert.match(studyPrompt(x),/Escreva a frase completa/);
 for(const answer of [x.expected,'A luz é usada na fotossíntese para produzir açúcares.','A luz serve para produzir açúcares.']){
  const r=studyResult(x,answer+' [end of text]',1,'Qwen');
  assert.equal(r.answer,answer);assert.equal(r.source.reference,'Página 1');
 }
});
test('R3: rejeita a variante Windows imprecisa, negação, informação extra e outro escopo',()=>{
 const x=STUDY.find(t=>t.id==='explain-0');
 for(const answer of ['A luz, que é usada para produzir açúcares, é crucial para a fotossíntese, permitindo que as plantas transformem luz, água e dióxido de carbono em açúcares.','A luz não é utilizada na fotossíntese para produzir açúcares.',x.expected+' A luz vira açúcar.',x.expected.replace('açúcares','acúcares')])assert.throws(()=>studyResult(x,answer+' [end of text]',1,'Qwen'));
 assert.throws(()=>studyResult(STUDY.find(t=>t.id==='explain-1'),x.expected+' [end of text]',1,'Qwen'));
});
