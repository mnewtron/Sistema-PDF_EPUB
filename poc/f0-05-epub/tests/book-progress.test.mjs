import test from 'node:test';
import assert from 'node:assert/strict';
import {virtualPage,createToolbarShortcut,VIRTUAL_PAGE_CHARS} from '../src/book-progress.ts';
test('primeira posição tem número 1 e total inclui todas as posições',()=>assert.deepEqual(virtualPage(0,206),{page:1,total:206}));
test('posição intermediária 7/206',()=>assert.deepEqual(virtualPage(6,206),{page:7,total:206}));
test('última tela indica final do livro',()=>assert.deepEqual(virtualPage(202,206,true),{page:206,total:206}));
test('livro de uma posição',()=>assert.deepEqual(virtualPage(0,1),{page:1,total:1}));
test('não inventa posição quando índice inválido ou vazio',()=>{for(const [i,n] of [[-1,3],[3,3],[0,0],[0,NaN],[1.5,4]])assert.equal(virtualPage(i,n),null)});
test('granularidade estável independente do layout',()=>assert.equal(VIRTUAL_PAGE_CHARS,1024));
function key(key,opts={}){const e=new Event('keydown',{cancelable:true});Object.assign(e,{key,...opts});return e;}
test('F8 funciona no documento pai e no documento do livro, sem duplicar listeners',()=>{let n=0;const s=createToolbarShortcut(()=>n++);const parent=new EventTarget(),frame=new EventTarget();s.bind(parent);s.bind(frame);s.bind(frame);assert.equal(parent.dispatchEvent(key('F8')),false);assert.equal(frame.dispatchEvent(key('F8')),false);assert.equal(n,2)});
test('teclas comuns, modificadores e repetição não alternam',()=>{let n=0;const s=createToolbarShortcut(()=>n++);const t=new EventTarget();s.bind(t);for(const e of [key('a'),key('F8',{ctrlKey:true}),key('F8',{shiftKey:true}),key('F8',{altKey:true}),key('F8',{metaKey:true}),key('F8',{isComposing:true})])assert.equal(t.dispatchEvent(e),true);assert.equal(t.dispatchEvent(key('F8',{repeat:true})),false);assert.equal(n,0)});
test('remover listener permite descarte e reinstalação',()=>{let n=0;const s=createToolbarShortcut(()=>n++);const t=new EventTarget();s.bind(t);s.unbind(t);t.dispatchEvent(key('F8'));assert.equal(n,0);s.bind(t);t.dispatchEvent(key('F8'));assert.equal(n,1)});
