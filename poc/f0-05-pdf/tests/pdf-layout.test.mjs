import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultPdfLayout, readPdfLayout, savePdfLayout, updatePdfLayout, handleLayoutShortcut, PDF_LAYOUT_KEY} from '../src/pdf-layout.ts';

function memoryStorage(raw=null) {
  const map=new Map(raw===null?[]:[[PDF_LAYOUT_KEY,raw]]);
  return {getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)};
}
function keyboard(key,extra={}){return {key,ctrlKey:false,altKey:false,shiftKey:false,metaKey:false,isComposing:false,repeat:false,defaultPrevented:false,preventDefault(){this.defaultPrevented=true},...extra}}

test('MR-019 inicia com painel visível e barras compactas',()=>{
  assert.deepEqual(defaultPdfLayout(),{showSidebar:true,showTools:true,compactTools:true});
  assert.deepEqual(readPdfLayout(memoryStorage()),defaultPdfLayout());
});
test('MR-019 F7 altera somente o painel lateral',()=>{
  const initial=defaultPdfLayout(), next=updatePdfLayout(initial,'sidebar');
  assert.deepEqual(next,{...initial,showSidebar:false});
  assert.deepEqual(updatePdfLayout(next,'sidebar'),initial);
});
test('MR-019 F8 altera as barras sem alterar painel ou densidade',()=>{
  const initial=updatePdfLayout(defaultPdfLayout(),'sidebar'), next=updatePdfLayout(initial,'tools');
  assert.deepEqual(next,{...initial,showTools:false});
  assert.deepEqual(updatePdfLayout(next,'tools'),initial);
});
test('MR-019 alternar compactação conserva painéis e é reversível',()=>{
  const initial={showSidebar:false,showTools:false,compactTools:true};
  assert.deepEqual(updatePdfLayout(initial,'compact'),{...initial,compactTools:false});
  assert.deepEqual(updatePdfLayout(updatePdfLayout(initial,'compact'),'compact'),initial);
});
test('MR-019 preferências completas são armazenadas e restauradas',()=>{
  const storage=memoryStorage(), layout={showSidebar:false,showTools:false,compactTools:false};
  savePdfLayout(layout,storage);
  assert.deepEqual(readPdfLayout(storage),layout);
  assert.deepEqual(JSON.parse(storage.getItem(PDF_LAYOUT_KEY)),layout);
});
test('MR-019 aceita somente valores booleanos válidos',()=>{
  assert.deepEqual(readPdfLayout(memoryStorage('{"showSidebar":false,"showTools":"false","compactTools":null}')),{showSidebar:false,showTools:true,compactTools:true});
});
test('MR-019 JSON inválido retorna padrão',()=>{
  for(const raw of ['{','null','[]','1','"texto"']) assert.deepEqual(readPdfLayout(memoryStorage(raw)),defaultPdfLayout());
});
test('MR-019 falha no armazenamento não impede a leitura',()=>{
  const storage={getItem(){throw new Error()},setItem(){throw new Error()}};
  assert.deepEqual(readPdfLayout(storage),defaultPdfLayout());
  assert.doesNotThrow(()=>savePdfLayout(defaultPdfLayout(),storage));
});
test('MR-019 F7 e F8 são tratados e impedem ação padrão',()=>{
  const actions=[];
  for(const key of ['F7','F8']){const event=keyboard(key);assert.equal(handleLayoutShortcut(event,a=>actions.push(a)),true);assert.equal(event.defaultPrevented,true);}
  assert.deepEqual(actions,['sidebar','tools']);
});
test('MR-019 manter F7/F8 pressionado não alterna continuamente',()=>{
  for(const key of ['F7','F8']){const event=keyboard(key,{repeat:true});assert.equal(handleLayoutShortcut(event,()=>assert.fail('repetição não deve alternar')),true);assert.equal(event.defaultPrevented,true);}
});
test('MR-019 não interfere em teclas com modificadores ou IME',()=>{
  for(const modifier of ['ctrlKey','altKey','shiftKey','metaKey','isComposing','defaultPrevented']){
    const event=keyboard('F8',{[modifier]:true});
    assert.equal(handleLayoutShortcut(event,()=>assert.fail()),false);
  }
});
test('MR-019 preserva Ctrl+O, outras teclas e navegação',()=>{
  for(const event of [keyboard('o',{ctrlKey:true}),keyboard('Escape'),keyboard('ArrowDown'),keyboard('F6')]){
    assert.equal(handleLayoutShortcut(event,()=>assert.fail()),false);
    assert.equal(event.defaultPrevented,false);
  }
});
