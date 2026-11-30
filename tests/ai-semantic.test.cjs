'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events'),{PassThrough}=require('node:stream');
const {rank,ready,createSemanticService}=require('../src/main/ai-semantic.cjs');
const job={version:1,query:'vegetais fabricam alimento',scope:['pdf-demo','epub-demo']};
const result=(scores)=>({version:1,dimension:384,elapsedMs:20,scores});
test('ranking mantém referência original, não inventa texto',()=>{const r=rank(job,result([.85,.82,.77,.76]));assert.equal(r.matches[0].reference,'Página 1');assert.match(r.matches[0].text,/fotossíntese/);assert.equal(r.dimension,384);});
test('limiar experimental rejeita baixa similaridade',()=>assert.deepEqual(rank(job,result([.81,.82,.80,.81])).matches,[]));
test('diferença insuficiente rejeita ambiguidade',()=>assert.deepEqual(rank(job,result([.85,.845,.80,.81])).matches,[]));
test('ranking restrito ao escopo',()=>assert.equal(rank({...job,scope:['epub-demo']},result([.87,.80])).matches[0].reference,'Capítulo 1 · parágrafo 1'));
test('rejeita resultado malformado, NaN, índice forjado, dimensão e tempo inválidos',()=>{for(const r of [null,result([.9]),result([NaN,.8,.8,.8]),result([2,.8,.8,.8]),{...result([.9,.8,.7,.6]),dimension:2},{...result([.9,.8,.7,.6]),elapsedMs:-1},{...result([.9,.8,.7,.6]),text:'falso'}])assert.throws(()=>rank(job,r));});
test('modelo ausente não é declarado disponível',()=>assert.equal(ready(null),false));
function harness(available=true){
 const frame={},wc={mainFrame:frame},w={webContents:wc,isDestroyed:()=>false},e={sender:wc,senderFrame:frame};let child,args,launches=0;
 const service=createSemanticService({getWindow:()=>w,runtime:()=>({root:'/tmp',python:'fixed.exe',model:'/model'}),isReady:()=>available,launch:(...a)=>{launches++;args=a;child=new EventEmitter();child.stdout=new PassThrough();child.stderr=new PassThrough();child.stdin=new PassThrough();child.kill=()=>{queueMicrotask(()=>child.emit('close',1));return true;};return child;}});
 return {service,e,child:()=>child,args:()=>args,launches:()=>launches};
}
test('IPC valida janela, aridade e entrada',async()=>{const {service,e,launches}=harness();assert.equal(service.status({sender:{}}).ok,false);assert.equal(service.cancel(e,1).ok,false);assert.equal((await service.search(e,{...job,path:'x'})).ok,false);assert.equal(launches(),0);});
test('sem runtime não executa nem cai silenciosamente para lexical',async()=>{const h=harness(false);assert.equal(h.service.status(h.e).value.available,false);assert.equal((await h.service.search(h.e,job)).ok,false);assert.equal(h.launches(),0);});
test('um processo sem shell, stdin, saída validada e concorrência bloqueada',async()=>{const h=harness();const p=h.service.search(h.e,job);assert.equal(h.args()[2].shell,false);assert.ok(!h.args()[1].includes(job.query));assert.equal((await h.service.search(h.e,job)).ok,false);h.child().stdout.write(JSON.stringify(result([.9,.8,.7,.6])));h.child().emit('close',0);assert.equal((await p).value.matches[0].reference,'Página 1');assert.equal(h.service.status(h.e).value.busy,false);});
test('cancelamento encerra e libera consulta',async()=>{const h=harness();const p=h.service.search(h.e,job);assert.equal(h.service.cancel(h.e).value,true);assert.match((await p).error,/cancelada/);assert.equal(h.service.status(h.e).value.busy,false);});
test('saída excessiva interrompe o processo',async()=>{const h=harness();const p=h.service.search(h.e,job);h.child().stdout.write(Buffer.alloc(8193));assert.match((await p).error,/excessiva/);});
test('erro de processo não expõe stderr',async()=>{const h=harness();const p=h.service.search(h.e,job);h.child().stderr.write('segredo');h.child().emit('close',1);assert.doesNotMatch((await p).error,/segredo/);});
