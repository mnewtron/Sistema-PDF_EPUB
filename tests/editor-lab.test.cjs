'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {validateJob,validateResult,createEditorLab,publishCopy,verifyFixture}=require('../src/main/editor-lab.cjs');
const preview={version:1,operation:'preview'},replace={version:1,operation:'replace',text:'Status: revisão'};
const png=Buffer.from('89504e470d0a1a0a0000000d494844520000000100000001080200000000000000','hex').toString('base64');
const pdf=Buffer.from('%PDF-1.4\n%%EOF\n');
function response(job){const edited=job.operation==='replace';return {ok:true,value:{version:1,edited,text:edited?job.text:'Status: EM REVISAO',pages:2,previews:[png,png],originalPreserved:true,page2Preserved:true,...(edited?{pdf:pdf.toString('base64')}:{})}};}
function harness(){const frame={url:'marcialreader://app/index.html'},webContents={mainFrame:frame},win={webContents,isDestroyed:()=>false};const event={sender:webContents,senderFrame:frame};let last;
 const dialog={showSaveDialog:async()=>({canceled:true})};
 const lab=createEditorLab({dialog,getWindow:()=>win,launch:job=>{last=job;return {promise:Promise.resolve(validateResult(response(job),job)),cancel:()=>{}};}});
 return {lab,event,dialog,job:()=>last,win};}
test('F5-01: solicitações fixas sem caminho ou bytes PDF',()=>{assert.deepEqual(validateJob(preview),preview);assert.deepEqual(validateJob(replace),replace);for(const j of [{...preview,path:'C:/pessoal.pdf'},{...replace,bytes:[1,2]},{...preview,operation:'exec'},null,{...preview,version:2}])assert.throws(()=>validateJob(j));});
test('F5-01: recusa conteúdo vazio, muito longo e comandos de controle',()=>{for(const text of ['',' ', 'Status: EM REVISAO','A'.repeat(81),'a\nb','\u0000','\u202e'])assert.throws(()=>validateJob({...replace,text}));});
test('F5-01: fixture coincide com hash aprovado',()=>assert.doesNotThrow(verifyFixture));
test('F5-01: valida resposta, sem entregar PDF ao renderer',()=>{const r=validateResult(response(replace),replace);assert.deepEqual(r.pdf,pdf);assert.ok(!Object.hasOwn(r.view,'pdf'));assert.equal(r.view.edited,true);assert.match(r.view.previews[0],/^data:image\/png;base64,/);assert.equal(validateResult(response(preview),preview).pdf,null);});
test('F5-01: rejeita resposta incompatível, retenção e PNG inválido',()=>{for(const changed of [{pages:3},{text:'outro'},{page2Preserved:false},{originalPreserved:false},{pdf:'AAAA'},{previews:['AAAA',png]},{path:'x'}])assert.throws(()=>validateResult({ok:true,value:{...response(replace).value,...changed}},replace));});
test('F5-01: restrição IPC e save antes da revisão',async()=>{const {lab,event,job}=harness();assert.equal((await lab.run({},preview)).ok,false);assert.equal((await lab.run(event,preview,'a')).ok,false);assert.equal((await lab.run(event,{...preview,path:'x'})).ok,false);assert.equal(job(),undefined);assert.equal((await lab.save(event)).ok,false);assert.equal((await lab.run(event,preview)).ok,true);assert.equal((await lab.save(event)).ok,false);});
test('F5-01: cancelamento do diálogo preserva edição; redefinir limpa',async()=>{const {lab,event}=harness();assert.equal((await lab.run(event,replace)).ok,true);assert.equal((await lab.save(event)).value.canceled,true);assert.equal((await lab.save(event)).value.canceled,true);assert.equal((await lab.cancel(event)).ok,true);assert.equal((await lab.save(event)).ok,false);});
test('F5-01: cancelamento de job não publica resultado tardio',async()=>{const {event,win}=harness();let finish,canceled=false;const lab=createEditorLab({dialog:{},getWindow:()=>win,launch:()=>({promise:new Promise(r=>finish=r),cancel:()=>{canceled=true;}})});const p=lab.run(event,replace);assert.equal((await lab.run(event,replace)).ok,false);await lab.cancel(event);finish(validateResult(response(replace),replace));assert.equal((await p).ok,false);assert.equal(canceled,true);assert.equal((await lab.save(event)).ok,false);});
test('F5-01: publicação exclusiva e preservação de cópia existente',()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'f501-'));try{const p=path.join(dir,'copy.pdf');publishCopy(p,pdf);assert.deepEqual(fs.readFileSync(p),pdf);assert.throws(()=>publishCopy(p,Buffer.from('outro')));assert.deepEqual(fs.readFileSync(p),pdf);assert.throws(()=>publishCopy(path.join(dir,'x.txt'),pdf));assert.deepEqual(fs.readdirSync(dir),['copy.pdf']);}finally{fs.rmSync(dir,{recursive:true,force:true});}});
const edit={id:4,text:'Status: revisão',font:'Times-Roman',size:20,color:'#008800',dx:12,dy:10};
const format={version:1,operation:'format',edits:[edit]};
const inspect={version:1,operation:'inspect'};
function formattedResponse(job){
 const edited=job.operation==='format',objects=[3,4,5,8].map(id=>({id,text:id===4?'Status: EM REVISAO':'Exemplo',font:'Helvetica',size:16,color:'#000000',dx:0,dy:0,...(job.edits?.find(e=>e.id===id)||{}),rect:[.1,.1,.4,.04]}));
 return {ok:true,value:{version:1,edited,text:objects[1].text,pages:2,previews:[png,png],originalPreserved:true,page2Preserved:true,objects,...(edited?{pdf:pdf.toString('base64')}:{})}};
}
test('F5-02: solicitações inspect e format estritas',()=>{assert.deepEqual(validateJob(inspect),inspect);assert.deepEqual(validateJob(format),format);assert.throws(()=>validateJob({...format,path:'PDF'}));assert.throws(()=>validateJob({...inspect,objectId:4}));});
test('F5-02: ordena e rejeita identificadores duplicados',()=>{assert.deepEqual(validateJob({...format,edits:[edit,{...edit,id:3}]}).edits.map(e=>e.id),[3,4]);for(const edits of [[],[edit,edit],[{...edit,id:1}],[{...edit,id:7}],[{...edit,id:9}],[{...edit,page:2}]])assert.throws(()=>validateJob({...format,edits}));});
test('F5-02: valida fonte, posições, tamanho, cor e controles',()=>{for(const v of [{font:'C:/fonte.ttf'},{font:'Symbol'},{size:5},{size:49},{size:NaN},{dx:201},{dy:-201},{color:'red'},{color:'#00880'},{text:'x\ny'},{text:'x'.repeat(81)}])assert.throws(()=>validateJob({...format,edits:[{...edit,...v}]}));});
test('F5-02: verifica objetos e dados de seleção, sem entregar PDF',()=>{for(const job of [inspect,format]){const r=validateResult(formattedResponse(job),job);assert.equal(r.view.objects.length,4);assert.equal(r.view.edited,job===format);assert.ok(!Object.hasOwn(r.view,'pdf'));}});
test('F5-02: recusa resposta com coordenadas, texto ou propriedades divergentes',()=>{for(const patch of [{rect:[.9,.1,.2,.1]},{rect:[0,0,0,1]},{id:7},{text:'outro'},{font:'Courier'},{size:21},{dx:0},{path:'x'}]){const r=formattedResponse(format);Object.assign(r.value.objects[1],patch);assert.throws(()=>validateResult(r,format));}});
test('F5-02: falha subsequente preserva a cópia validada e reset descarta',async()=>{const {event,win}=harness();const lab=createEditorLab({dialog:{showSaveDialog:async()=>({canceled:true})},getWindow:()=>win,launch:job=>({promise:job.operation==='format'?Promise.reject(Error('colisão')):Promise.resolve(validateResult(response(job),job)),cancel:()=>{}})});assert.equal((await lab.run(event,replace)).ok,true);assert.equal((await lab.run(event,format)).ok,false);assert.equal((await lab.save(event)).value.canceled,true);lab.reset();assert.equal((await lab.save(event)).ok,false);});
const initialImage={id:1,asset:'azul',x:60,y:500,width:180,height:108};
const greenImage={...initialImage,asset:'verde'};
const imageJob=images=>({version:1,operation:'image-edit',images});
const imageInspect={version:1,operation:'image-inspect'};
const {verifyAssets}=require('../src/main/editor-lab.cjs');
const {startHistory,record,undo,redo}=require('../src/renderer/editor-history.ts');
test('F5-03: verifica os três ativos sintéticos por hash',()=>assert.doesNotThrow(verifyAssets));
test('F5-03: solicitações de imagens estritas e exclusão total permitida',()=>{
 assert.deepEqual(validateJob(imageInspect),imageInspect);
 assert.deepEqual(validateJob(imageJob([])),imageJob([]));
 assert.deepEqual(validateJob(imageJob([greenImage])),imageJob([greenImage]));
 for(const j of [{...imageInspect,path:'a.pdf'},imageJob([initialImage]),imageJob([greenImage,greenImage]),imageJob([{...greenImage,asset:'C:/imagem.jpg'}]),imageJob([{...greenImage,bytes:[1]}]),imageJob([{...greenImage,x:500}]),imageJob([{...greenImage,width:0}]),imageJob([{...greenImage,y:NaN}])])assert.throws(()=>validateJob(j));
});
test('F5-03: ordenação dos objetos e rejeição de identificadores inválidos',()=>{
 assert.deepEqual(validateJob(imageJob([{...greenImage,id:2,x:330},greenImage])).images.map(o=>o.id),[1,2]);
 for(const id of [0,1.1,4,'1'])assert.throws(()=>validateJob(imageJob([{...greenImage,id}])));
});
function imageResponse(job){const edited=job.operation==='image-edit';return {ok:true,value:{version:1,edited,text:'',pages:2,previews:[png,png],originalPreserved:true,page2Preserved:true,images:edited?job.images:[initialImage],...(edited?{pdf:pdf.toString('base64')}:{})}};}
test('F5-03: resposta de imagens vincula a prévia e a cópia ao plano',()=>{
 for(const j of [imageInspect,imageJob([greenImage]),imageJob([])]){const r=validateResult(imageResponse(j),j);assert.deepEqual(r.view.images,j.images??[initialImage]);assert.equal(r.view.edited,j.operation==='image-edit');assert.ok(!Object.hasOwn(r.view,'pdf'));}
 for(const changed of [{images:[initialImage]},{images:[{...greenImage,x:0}]},{images:[{...greenImage,asset:'arquivo'}]},{page2Preserved:false},{path:'x'}]){const j=imageJob([greenImage]);assert.throws(()=>validateResult({ok:true,value:{...imageResponse(j).value,...changed}},j));}
});
test('F5-03: desfazer e refazer restauram estados sem mutação',()=>{
 const a=startHistory([initialImage]),b=record(a,[greenImage]),c=record(b,[]);
 assert.deepEqual(undo(c).current,[greenImage]);assert.deepEqual(undo(undo(c)).current,[initialImage]);
 assert.deepEqual(redo(undo(c)).current,[]);assert.deepEqual(a.past,[]);assert.deepEqual(c.current,[]);
});
test('F5-03: nova edição após desfazer elimina caminho de refazer',()=>{
 const a=startHistory([]),b=record(a,[greenImage]),c=undo(b),d=record(c,[{...greenImage,x:75}]);
 assert.equal(c.future.length,1);assert.equal(d.future.length,0);assert.equal(redo(d),d);
});
test('F5-03: histórico limitado a trinta passos e sem duplicatas consecutivas',()=>{
 let h=startHistory(0);for(let i=1;i<=40;i++)h=record(h,i);
 assert.equal(h.past.length,30);assert.equal(h.past[0],10);assert.equal(record(h,40),h);
 for(let i=0;i<30;i++)h=undo(h);assert.equal(h.current,10);assert.equal(undo(h),h);
 for(let i=0;i<30;i++)h=redo(h);assert.equal(h.current,40);
});
