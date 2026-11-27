// Teste opcional: React real + DOM jsdom; PDF.js e IPC simulados.
// Executar com jsdom fornecido via NODE_PATH, sem alterar package.json/lock.
// Argumento opcional: caminho do main.tsx MR-018B copiado para src/ (reprodução).
const {JSDOM}=require('jsdom');
const path=require('node:path'), fs=require('node:fs'), assert=require('node:assert/strict');
const {createRequire}=require('node:module');
const root=path.resolve(__dirname,'..');
const req=createRequire(path.join(root,'package.json'));
const ts=req('typescript');
const dom=new JSDOM('<!DOCTYPE html><div id="root"></div>',{url:'https://local.test',pretendToBeVisual:true});
for(const name of ['window','document','Node','HTMLElement','HTMLCanvasElement','localStorage','Event','MouseEvent','KeyboardEvent']) global[name]=name==='window'?dom.window:dom.window[name];
global.requestAnimationFrame=dom.window.requestAnimationFrame.bind(dom.window);
global.IS_REACT_ACT_ENVIRONMENT=true;
const React=req('react'); const act=React.act;
let lot=0, destroyed=0, renderCount=0;
window.marcial={openPdf:async (slots,remainingBytes)=>{
 const n=lot++===0?3:5;
 assert.equal(slots,5); assert.equal(remainingBytes,150*1024*1024);
 return {files:Array.from({length:n},(_,i)=>({name:`Lote-${lot}-PDF-${i+1}.pdf`,bytes:new Uint8Array([37,80,68,70,45])})),errors:[]};
}};
const pdfjs={
 GlobalWorkerOptions:{}, getDocument(){const task={destroy:async()=>{destroyed++}};
 task.promise=Promise.resolve({numPages:3,loadingTask:task,getPage:async()=>({getViewport:({scale})=>({width:600*scale,height:800*scale}),render:({canvas})=>{assert.equal(canvas.tagName,'CANVAS');renderCount++;return {promise:Promise.resolve(),cancel(){}}}})});
 return task;}
};
const imports=new Map();
function load(file){
 if(imports.has(file))return imports.get(file);
 const mod={exports:{}};imports.set(file,mod.exports);
 const src=fs.readFileSync(file,'utf8');
 const {outputText}=ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}});
 function localRequire(spec){
   if(spec==='pdfjs-dist')return pdfjs;
   if(spec.endsWith('?url'))return 'mock-worker.mjs';
   if(spec.endsWith('.css'))return {};
   if(spec.startsWith('.'))return load(path.resolve(path.dirname(file),spec+'.ts'));
   return req(spec);
 }
 new Function('require','module','exports',outputText)(localRequire,mod,mod.exports);
 imports.set(file,mod.exports);return mod.exports;
}
const q=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s));
async function click(el, type='click'){assert.ok(el);await act(async()=>el.dispatchEvent(new MouseEvent(type,{bubbles:true,cancelable:true,button:type==='contextmenu'?2:0})));}
async function open(){await click(q('.ribbon .primary'));}
async function closeAll(){await click(q('.pdf-tab'),'contextmenu');await click(all('[role=menuitem]').find(e=>e.textContent==='Fechar todas as abas'));}
function checkRender(n){assert.equal(all('.pdf-tab').length,n);assert.equal(all('.reader canvas').length,1);assert.match(q('footer [role=status]').textContent,/Página renderizada/);}
async function run(){
 const baseline=process.argv[2];
 const old=!!baseline;
 const errors=[],originalError=console.error;
 console.error=(...args)=>{errors.push(args.map(String).join(' '));};
 await act(async()=>load(old?path.resolve(baseline):path.join(root,'src','main.tsx')));
 await open(); checkRender(3);await closeAll();
 const children=all('.welcome-card > *').length;
 console.log('Filhos da tela inicial após fechar 3:',children);
 if(old){
   assert.equal(children,0,'a versão antiga deve reproduzir o cartão apagado');
   try{await open()}catch(e){errors.push(String(e))}
   const reproduced=errors.some(e=>e.includes('NotFoundError')||e.includes('not a child')||e.includes('is not a child'));
   console.log('Erros na versão anterior:',errors.map(e=>e.slice(0,140)));
   assert.ok(reproduced,'erro antigo não reproduzido');
   console.log('MR-018B: reprodução confirmada');
 }else{
   assert.equal(children,5);
   for(let i=1;i<=5;i++){
     await open();checkRender(5);
     await click(all('.tab-select')[0]);checkRender(5);
     await click(q('[aria-label="Aumentar zoom"]'));checkRender(5);
     assert.equal(q('.reader canvas').width,750);
     await click(all('.tab-select')[4]);checkRender(5);
     assert.equal(q('.reader canvas').width,600);
     await click(all('.tab-select')[0]);checkRender(5);
     assert.equal(q('.reader canvas').width,750);
     await closeAll();assert.equal(all('.welcome-card > *').length,5);assert.equal(all('.pdf-tab').length,0);
     console.log('Ciclo',i,'OK');
   }
   assert.equal(destroyed,28);assert.equal(errors.length,0,JSON.stringify(errors));
   console.log('MR-018C: 28 documentos carregados/fechados e destruídos no simulador; renderizações:',renderCount,'; sem erros da interface.');
 }
 console.error=originalError;dom.window.close();
}
run().catch(e=>{console.log(e);dom.window.close();process.exitCode=1;});
