import test from 'node:test';
import assert from 'node:assert/strict';
import {createPageKeys} from '../src/page-keys.ts';
function setup(){
  let open=true,busy=false; const turns=[]; const shell=new EventTarget(),frame=new EventTarget();
  const keys=createPageKeys(d=>turns.push(d),()=>open,()=>busy);
  keys.bind(shell); keys.bind(frame);
  function send(key,opts={},target=frame,path){
    const e=new Event('keydown',{cancelable:true});Object.assign(e,{key,...opts});
    if(path)Object.defineProperty(e,'composedPath',{value:()=>path});
    target.dispatchEvent(e);return e.defaultPrevented;
  }
  return {keys,shell,frame,turns,send,open:v=>open=v,busy:v=>busy=v};
}
test('seta para baixo avança, para cima retrocede',()=>{const h=setup();assert.equal(h.send('ArrowDown'),true);assert.equal(h.send('ArrowUp'),true);assert.deepEqual(h.turns,['next','prev'])});
test('janela e capítulos distintos, sem listener duplicado',()=>{const h=setup();h.keys.bind(h.shell);h.send('ArrowDown',{},h.shell);const chapter=new EventTarget();h.keys.bind(chapter);h.send('ArrowUp',{},chapter);assert.deepEqual(h.turns,['next','prev'])});
test('sem livro aberto não captura teclas',()=>{const h=setup();h.open(false);assert.equal(h.send('ArrowDown'),false);assert.deepEqual(h.turns,[])});
test('ocupado ou tecla mantida não enfileira viradas',()=>{const h=setup();h.busy(true);assert.equal(h.send('ArrowDown'),true);h.busy(false);assert.equal(h.send('ArrowDown',{repeat:true}),true);assert.deepEqual(h.turns,[]);h.send('ArrowDown');assert.deepEqual(h.turns,['next'])});
test('não interfere em outras teclas, modificadores ou composição',()=>{const h=setup();for(const k of ['F8','ArrowLeft','ArrowRight','a'])assert.equal(h.send(k),false);for(const p of ['ctrlKey','altKey','shiftKey','metaKey','isComposing'])assert.equal(h.send('ArrowUp',{[p]:true}),false);assert.deepEqual(h.turns,[])});
test('preserva setas de seleção e campos editáveis, inclusive ancestrais',()=>{const h=setup();for(const tag of ['select','input','textarea','[role="slider"]','[role="combobox"]'])assert.equal(h.send('ArrowDown',{},h.shell,[{}, {matches:s=>s.split(', ').includes(tag)}]),false);assert.equal(h.send('ArrowUp',{},h.frame,[{isContentEditable:true}]),false);assert.deepEqual(h.turns,[])});
test('remoção e reinstalação do listener',()=>{const h=setup();h.keys.unbind(h.frame);assert.equal(h.send('ArrowDown'),false);h.keys.bind(h.frame);assert.equal(h.send('ArrowUp'),true);assert.deepEqual(h.turns,['prev'])});
