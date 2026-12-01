'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {validatePdfCopyTarget,pdfCopyError}=require('../src/main/pdf-copy-target.cjs');
const {writeNew}=require('../src/main/notebook.cjs');
const {createPdfService}=require('../src/main/pdf-service.cjs');
const {ORIGIN}=require('../src/main/security.cjs');
const src=path.resolve(__dirname,'../resources/fixtures/estudo_A.pdf');
async function fixture(t){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'mr-f1002a-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const original=await fs.readFile(src),annotated=Buffer.concat([original,Buffer.from('\n% test suffix\n')]);
 const frame={url:ORIGIN},wc={mainFrame:frame},win={webContents:wc,isDestroyed:()=>false},e={sender:wc,senderFrame:frame};
 const d={showOpenDialog:async()=>({filePaths:[src]}),showSaveDialog:async()=>({filePath:path.join(dir,'cópia.pdf')})};
 const svc=createPdfService(d,()=>win,{getPdfDirectory:()=>'',setPdfDirectory:()=>{}});
 const id=(await svc.open(e,1)).value.files[0].id;
 return {dir,original,annotated,svc,d,e,id};
}
test('F10-02A: destino local e acentuação preservados em cópia anotada',async t=>{
 const {dir,original,annotated,svc,e,id}=await fixture(t);
 const result=await svc.saveAnnotatedCopy(e,id,annotated);assert.equal(result.ok,true);
 assert.deepEqual(await fs.readFile(path.join(dir,'cópia.pdf')),annotated);assert.deepEqual(await fs.readFile(src),original);
 assert.deepEqual(await fs.readdir(dir),['cópia.pdf']);
});
test('F10-02A: as duas operações bloqueiam destinos novos dentro do projeto',async t=>{
 const {original,annotated,svc,d,e,id}=await fixture(t);
 d.showSaveDialog=async()=>({filePath:path.resolve(__dirname,'f1002a-destino-nao-criar.pdf')});
 for(const [fn,bytes] of [['saveAnnotatedCopy',annotated],['saveOrganizedCopy',original]]){const r=await svc[fn](e,id,bytes);assert.equal(r.ok,false);assert.match(r.error,/fora da pasta do projeto/);}
 await assert.rejects(fs.stat(path.resolve(__dirname,'f1002a-destino-nao-criar.pdf')));
});
test('F10-02A: colisão no original e em outra cópia preserva todos os bytes',async t=>{
 const {dir,original,annotated,svc,d,e,id}=await fixture(t);
 for(const f of [src,path.join(dir,'existente.pdf')]){if(f!==src)await fs.writeFile(f,'existente');const before=await fs.readFile(f);d.showSaveDialog=async()=>({filePath:f});
 for(const [fn,bytes] of [['saveAnnotatedCopy',annotated],['saveOrganizedCopy',original]]){const r=await svc[fn](e,id,bytes);assert.equal(r.ok,false);assert.match(r.error,/já existe/);}
 assert.deepEqual(await fs.readFile(f),before);}
});
test('F10-02A: cancelamento sem saída e sem perda do original',async t=>{
 const {dir,original,annotated,svc,d,e,id}=await fixture(t);d.showSaveDialog=async()=>({canceled:true});
 for(const [fn,bytes] of [['saveAnnotatedCopy',annotated],['saveOrganizedCopy',original]])assert.equal((await svc[fn](e,id,bytes)).value.canceled,true);
 assert.deepEqual(await fs.readdir(dir),[]);assert.deepEqual(await fs.readFile(src),original);
});
test('F10-02A: fechamento durante diálogo bloqueia gravação anotada',async t=>{
 const {dir,svc,d,e,id,annotated}=await fixture(t);let resolve;d.showSaveDialog=()=>new Promise(r=>resolve=r);
 const pending=svc.saveAnnotatedCopy(e,id,annotated);svc.release(e,id);resolve({filePath:path.join(dir,'nova.pdf')});
 assert.equal((await pending).ok,false);assert.deepEqual(await fs.readdir(dir),[]);
});
test('F10-02A: guarda antes da publicação remove estágio temporário',async t=>{
 const {dir}=await fixture(t);const target=path.join(dir,'nova.pdf');let checks=0;
 await assert.rejects(writeNew(target,Buffer.from('staging'),'pdf',()=>{checks++;throw Error('Gravação cancelada.');}),/cancelada/);
 assert.equal(checks,1);assert.deepEqual(await fs.readdir(dir),[]);
});
test('F10-02A: bloqueia extensão, caminhos relativos e compartilhamento',async t=>{
 const {dir}=await fixture(t);
 for(const p of ['relativo.pdf',path.join(dir,'arquivo.exe'),'//servidor/share/a.pdf','\\\\servidor\\share\\a.pdf'])assert.throws(()=>validatePdfCopyTarget(p),/disco local/);
});
test('F10-02A: diagnóstico de acesso, espaço, inexistência e publicação exclusiva',()=>{
 for(const [code,pattern] of [['EEXIST',/já existe/],['ENOSPC',/Espaço insuficiente/],['EACCES',/sem permissão/],['ENOENT',/não encontrada/],['EXDEV',/publicação exclusiva/]])assert.match(pdfCopyError(Object.assign(Error('internal'),{code})),pattern);
 assert.doesNotMatch(pdfCopyError(Error('C:\\secret\\file')),/secret/);
});
test('F10-02A: pasta redirecionada não aceita (link/junction)',async t=>{
 const {dir}=await fixture(t),real=path.join(dir,'real'),link=path.join(dir,'link');await fs.mkdir(real);
 await fs.symlink(real,link,process.platform==='win32'?'junction':'dir');
 assert.throws(()=>validatePdfCopyTarget(path.join(link,'a.pdf')),/Pasta de destino inválida/);assert.deepEqual(await fs.readdir(real),[]);
});
