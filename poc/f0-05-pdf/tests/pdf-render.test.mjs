import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {startPageRender} from '../src/pdf-render.ts';

function deferred() {
  let resolve, reject;
  const promise = new Promise((r, j) => { resolve = r; reject = j; });
  return {promise, resolve, reject};
}
const settle = () => new Promise(resolve => setImmediate(resolve));

function setup({width=600, height=800, pageWait=null, renderWait=null, pageError=null, renderError=null}={}) {
  const calls = {pages:[], renders:[], cancelled:0, success:[], errors:0};
  const canvas={width:300,height:150};
  const pdfPage={
    getViewport: ({scale})=>({width:width*scale,height:height*scale}),
    render: options=>{
      calls.renders.push(options);
      if (renderError) throw renderError;
      return {promise:renderWait?.promise??Promise.resolve(),cancel(){calls.cancelled++;renderWait?.reject(new Error('render cancelled'));}};
    }
  };
  const doc={getPage(n){calls.pages.push(n);return pageError?Promise.reject(pageError):pageWait?.promise??Promise.resolve(pdfPage);}};
  const start=(p=1,z=100,target=canvas)=>startPageRender(doc,p,z,target,limited=>calls.success.push(limited),()=>calls.errors++);
  return {calls,canvas,pdfPage,start};
}

test('MR-018C renderiza somente no canvas recebido, com página e zoom solicitados',async()=>{
  const f=setup(); f.start(7,125); await settle();
  assert.deepEqual(f.calls.pages,[7]); assert.equal(f.calls.renders.length,1);
  assert.equal(f.calls.renders[0].canvas,f.canvas);
  assert.deepEqual([f.canvas.width,f.canvas.height],[750,1000]);
  assert.deepEqual(f.calls.success,[false]); assert.equal(f.calls.errors,0);
});
test('MR-018C preserva limites de resolução de páginas grandes',async()=>{
  const f=setup({width:20000,height:30000});f.start(1,200);await settle();
  assert.ok(f.canvas.width<=8192 && f.canvas.height<=8192);
  assert.ok(f.canvas.width*f.canvas.height <= 8000000+f.canvas.width+f.canvas.height+1);
  assert.deepEqual(f.calls.success,[true]);
});
test('MR-018C fechar antes de getPage concluir não inicia renderização',async()=>{
  const pending=deferred(), f=setup({pageWait:pending});
  const cancel=f.start();cancel();pending.resolve(f.pdfPage);await settle();
  assert.equal(f.calls.renders.length,0);assert.deepEqual(f.calls.success,[]);assert.equal(f.calls.errors,0);
  assert.deepEqual([f.canvas.width,f.canvas.height],[300,150]);
});
test('MR-018C cancela render em andamento uma única vez, sem falso erro',async()=>{
  const pending=deferred(), f=setup({renderWait:pending});
  const cancel=f.start();await settle();cancel();cancel();await settle();
  assert.equal(f.calls.cancelled,1);assert.deepEqual(f.calls.success,[]);assert.equal(f.calls.errors,0);
});
test('MR-018C troca de aba mantém render novo independente do anterior',async()=>{
  const pending=deferred(), old=setup({renderWait:pending}), next=setup();
  const cancel=old.start();await settle();
  cancel();next.start(2,200);await settle();
  assert.equal(old.calls.cancelled,1);assert.equal(old.calls.errors,0);
  assert.notEqual(old.canvas,next.canvas);assert.deepEqual(next.calls.success,[false]);
  assert.deepEqual([next.canvas.width,next.canvas.height],[1200,1600]);
});
test('MR-018C falha de getPage é comunicada sem apagar interface',async()=>{
  const f=setup({pageError:new Error('bad page')});f.start();await settle();
  assert.equal(f.calls.errors,1);assert.equal(f.calls.renders.length,0);
});
test('MR-018C falha de render é comunicada sem apagar interface',async()=>{
  const f=setup({renderError:new Error('bad render')});f.start();await settle();
  assert.equal(f.calls.errors,1);assert.deepEqual(f.calls.success,[]);
});
test('MR-018C falha tardia de getPage após fechar não altera estado da interface',async()=>{
  const pending=deferred(), f=setup({pageWait:pending});
  const cancel=f.start();cancel();pending.reject(new Error('closed document'));await settle();
  assert.equal(f.calls.errors,0);assert.deepEqual(f.calls.success,[]);
});
test('MR-018C contrato estático: React possui o canvas e cada tela tem identidade distinta',()=>{
  const main=readFileSync(new URL('../src/main.tsx',import.meta.url),'utf8');
  const render=readFileSync(new URL('../src/pdf-render.ts',import.meta.url),'utf8');
  assert.match(main,/<div key="pdf-reader" className="reader"/);
  assert.match(main,/<div key="welcome" className="welcome"/);
  assert.match(main,/<canvas key=\{\x60\$\{id\}:\$\{page\}:\$\{zoom\}\x60\} ref=\{canvasRef\}/);
  assert.doesNotMatch(main+render,/\.(replaceChildren|removeChild|appendChild|insertBefore)\s*\(|\.innerHTML\s*=|\.textContent\s*=/);
});
