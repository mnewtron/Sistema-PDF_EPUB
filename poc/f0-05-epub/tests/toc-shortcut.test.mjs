import test from 'node:test';
import assert from 'node:assert/strict';
import {createToolbarShortcut,createTocShortcut} from '../src/book-progress.ts';
function send(target,key,opts={}){
  const e=new Event('keydown',{cancelable:true});Object.assign(e,{key,...opts});
  target.dispatchEvent(e);return e.defaultPrevented;
}
function setup(){let toc=true,tools=true;const shell=new EventTarget(),chapter=new EventTarget();
  const f7=createTocShortcut(()=>{toc=!toc}),f8=createToolbarShortcut(()=>{tools=!tools});
  for(const target of [shell,chapter]){f7.bind(target);f8.bind(target)}
  return {shell,chapter,f7,f8,state:()=>[toc,tools]};
}
test('F7 alterna sumário no shell, sem alterar ferramentas',()=>{const h=setup();assert.equal(send(h.shell,'F7'),true);assert.deepEqual(h.state(),[false,true]);send(h.shell,'F7');assert.deepEqual(h.state(),[true,true])});
test('F7 funciona em capítulos e não duplica listener',()=>{const h=setup();h.f7.bind(h.chapter);send(h.chapter,'F7');assert.deepEqual(h.state(),[false,true]);const next=new EventTarget();h.f7.bind(next);send(next,'F7');assert.deepEqual(h.state(),[true,true])});
test('F7 e F8 são independentes inclusive com os dois painéis ocultos',()=>{const h=setup();send(h.chapter,'F7');send(h.chapter,'F8');assert.deepEqual(h.state(),[false,false]);send(h.shell,'F7');assert.deepEqual(h.state(),[true,false]);send(h.chapter,'F8');assert.deepEqual(h.state(),[true,true])});
test('modificadores e composição não interceptam F7',()=>{const h=setup();for(const p of ['ctrlKey','altKey','metaKey','shiftKey','isComposing'])assert.equal(send(h.chapter,'F7',{[p]:true}),false);assert.deepEqual(h.state(),[true,true])});
test('repetição é consumida sem alternar; outras teclas não são interceptadas',()=>{const h=setup();assert.equal(send(h.shell,'F7',{repeat:true}),true);for(const k of ['ArrowUp','ArrowDown','a','F6'])assert.equal(send(h.shell,k),false);assert.deepEqual(h.state(),[true,true])});
test('remoção e reinstalação do F7 não afeta o F8',()=>{const h=setup();h.f7.unbind(h.chapter);assert.equal(send(h.chapter,'F7'),false);send(h.chapter,'F8');assert.deepEqual(h.state(),[true,false]);h.f7.bind(h.chapter);send(h.chapter,'F7');assert.deepEqual(h.state(),[false,false])});
