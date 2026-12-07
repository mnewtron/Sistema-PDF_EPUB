'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises'),os=require('node:os');
const {canonicalRects,displayRect}=require('../src/modules/pdf/anchor-model.ts');
const {createPdfService}=require('../src/main/pdf-service.cjs');
const {openStore}=require('../src/main/store.cjs');
const {ORIGIN}=require('../src/main/security.cjs');
const root=path.join(__dirname,'../resources/fixtures'),a=path.join(root,'estudo_A.pdf'),b=path.join(root,'estudo_B.pdf'),epub=path.join(root,'MarcialReader_teste_epub2.epub');
const near=(a,b)=>assert.ok(a.every((n,i)=>Math.abs(n-b[i])<1e-8),JSON.stringify({a,b}));
function geometry(scale=1,rotation=0){
 const view=[10,20,210,120];
 if(rotation===90)return {view,viewport:{width:100*scale,height:200*scale,convertToPdfPoint:(x,y)=>[10+y/scale,20+x/scale],convertToViewportPoint:(x,y)=>[(y-20)*scale,(x-10)*scale]}};
 return {view,viewport:{width:200*scale,height:100*scale,convertToPdfPoint:(x,y)=>[10+x/scale,120-y/scale],convertToViewportPoint:(x,y)=>[(x-10)*scale,(120-y)*scale]}};
}
test('âncoras independentes do zoom, posicionamento e origem PDF',()=>{
 for(const scale of [.5,1,2]){const w=200*scale,h=100*scale,p={left:30,top:50,right:30+w,bottom:50+h};const r={left:30+w*.2,top:50+h*.3,right:30+w*.6,bottom:50+h*.5}; const [q]=canonicalRects([r],p,geometry(scale));near(q,[.2,.3,.6,.5]);near(displayRect(q,geometry(2)),[.2,.3,.6,.5]);}
});
test('geometria canônica de página com rotação de 90°',()=>{
 const g=geometry(1,90),p={left:0,top:0,right:100,bottom:200};const [q]=canonicalRects([{left:50,top:40,right:70,bottom:120}],p,g);near(q,[.2,.3,.6,.5]);near(displayRect(q,g),[.5,.2,.7,.6]);
});
test('recorta fora do papel, ignora vazios e duplicatas; rejeita inválidos',()=>{
 const g=geometry(),p={left:0,top:0,right:200,bottom:100};const rect={left:-20,top:5,right:50,bottom:25};
 const out=canonicalRects([rect,rect,{left:201,top:0,right:230,bottom:10},{left:NaN,top:0,right:10,bottom:10}],p,g);
 assert.equal(out.length,1);near(out[0],[0,.05,.25,.25]);assert.equal(displayRect([0,0,NaN,1],g),null);assert.equal(displayRect([.5,.5,.2,.2],g),null);
});
function fixture(store,selected){
 const frame={url:ORIGIN},wc={mainFrame:frame},win={webContents:wc,isDestroyed:()=>false},ev={sender:wc,senderFrame:frame};
 const svc=createPdfService({showOpenDialog:async()=>({canceled:false,filePaths:selected})},()=>win,store);
 return {svc,ev};
}
const mark={type:'highlight',color:'yellow',anchor:{page:1,rects:[[.1,.2,.3,.4]]},quote:'Trecho local'};
test('marcações via lease PDF; origem, formato, campos e limites',async()=>{
 const db=openStore(':memory:');try{
 const {svc,ev}=fixture(db,[a,b,epub]);const r=await svc.openDocuments(ev,3,'all');const [x,y,z]=r.value.files.map(f=>f.id);
 assert.equal(svc.listStudy({},x).ok,false);assert.equal(svc.listStudy(ev,z).ok,false);assert.equal(svc.listStudy(ev,'C:/arquivo.pdf').ok,false);
 assert.equal(svc.addStudy(ev,x,{...mark,documentId:y}).ok,false);assert.equal(svc.addStudy(ev,x,{...mark,quote:''}).ok,false);
 assert.equal(svc.addStudy(ev,x,{...mark,anchor:{page:0,rects:[[.1,.2,.3,.4]]}}).ok,false);assert.equal(svc.addStudy(ev,x,{...mark,color:'unknown'}).ok,false);
 const added=svc.addStudy(ev,x,mark);assert.equal(added.ok,true);assert.equal(svc.listStudy(ev,x).value[0].quote,mark.quote);assert.equal(svc.listStudy(ev,y).value.length,0);
 assert.equal(svc.removeStudy(ev,y,added.value).value,false);assert.equal(svc.removeStudy(ev,x,added.value).value,true);
 assert.equal(svc.listStudy(ev,x).value.length,0);svc.release(ev,x);assert.equal(svc.addStudy(ev,x,mark).ok,false);
 }finally{db.close();}
});
test('mesmos bytes compartilham identidade, revisões distintas não; persistência e originais',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'mr-study-'));let db;
 try{const original=await fs.readFile(a),second=path.join(dir,'copia.pdf'),revised=path.join(dir,'revisao.pdf');await fs.copyFile(a,second);await fs.copyFile(b,revised);
 const dbpath=path.join(dir,'db.sqlite');db=openStore(dbpath);let {svc,ev}=fixture(db,[a,second,revised]);const r=await svc.openDocuments(ev,3,'all');const [x,y,z]=r.value.files.map(f=>f.id);
 assert.equal(svc.addStudy(ev,x,mark).ok,true);assert.equal(svc.listStudy(ev,y).value.length,1);assert.equal(svc.listStudy(ev,z).value.length,0);db.close();db=null;
 db=openStore(dbpath);({svc,ev}=fixture(db,[second]));const rr=await svc.openDocuments(ev,1,'all');assert.equal(svc.listStudy(ev,rr.value.files[0].id).value[0].quote,mark.quote);
 assert.deepEqual(await fs.readFile(a),original);assert.deepEqual(await fs.readFile(second),original);assert.equal(db.integrity(),true);
 }finally{db?.close();await fs.rm(dir,{recursive:true,force:true});}
});
test('limite explícito, sem truncar silenciosamente as 500 primeiras marcações',async()=>{
 const db=openStore(':memory:');try{const {svc,ev}=fixture(db,[a]);const r=await svc.openDocuments(ev,1,'all');const key=r.value.files[0].id;
 for(let i=0;i<500;i++)assert.equal(svc.addStudy(ev,key,mark).ok,true);
 assert.equal(svc.addStudy(ev,key,mark).ok,false);assert.equal(svc.listStudy(ev,key).value.length,500);
 }finally{db.close();}
});
test('pontos gráficos canônicos são estáveis em zoom e rotação',()=>{
 const {canonicalPoint,displayPoint,drawingBounds}=require('../src/modules/pdf/anchor-model.ts');
 const g=geometry(2,90),p={left:10,top:20,right:210,bottom:420},pt=canonicalPoint(110,120,p,g);
 near(pt,[.25,.5]);near(displayPoint(pt,g),[.5,.25]);assert.ok(drawingBounds([[.1,.3],[.5,.3]])[3]>.3);
});
test('arrastar arquivos usa as mesmas autorizações, limites e validações do seletor',async()=>{
 const db=openStore(':memory:');try{
 const {svc,ev}=fixture(db,[]);
 assert.equal((await svc.dropDocuments({},2,[a])).ok,false);
 assert.equal((await svc.dropDocuments(ev,2,['relative.pdf'])).ok,false);
 assert.equal((await svc.dropDocuments(ev,6,[a])).ok,false);
 assert.equal((await svc.dropDocuments(ev,2,[])).ok,false);
 const r=await svc.dropDocuments(ev,2,[a,a,epub,b]);
 assert.equal(r.ok,true);assert.deepEqual(r.value.files.map(f=>f.format),['pdf','epub']);
 assert.match(r.value.errors[0],/cinco abas/);assert.equal(db.getPdfDirectory(),path.dirname(epub));
 const x=await svc.dropDocuments(ev,1,[path.join(root,'invalid.txt'),b]);assert.equal(x.value.errors.length,1);assert.equal(x.value.files.length,1);
 }finally{db.close();}
});
test('todos os formatos gráficos, tachado e notas são validados e isolados',async()=>{
 const db=openStore(':memory:');try{
 const {svc,ev}=fixture(db,[a,b]);const r=await svc.openDocuments(ev,2,'all');const [x,y]=r.value.files.map(f=>f.id);
 const rect=mark.anchor;
 for(const type of ['strikeout','rectangle','ellipse','note','arrow','freehand']){
  const anchor=['arrow','freehand'].includes(type)?{...rect,points:[[.15,.22],[.25,.35]]}:rect;
  const v={type,color:'blue',anchor,quote:type==='strikeout'?'Trecho':'',note:type==='note'?'Nota com acentuação':'',tag:'estudo'};
  const out=svc.addStudy(ev,x,v);assert.equal(out.ok,true,type);
  assert.equal(svc.updateStudy(ev,y,out.value,{color:'pink',note:'Outro',tag:''}).value,false);
  assert.equal(svc.updateStudy(ev,x,out.value,{color:'green',note:'Revisão',tag:'prova'}).value,true);
 }
 assert.equal(svc.listStudy(ev,x).value.length,6);
 assert.ok(svc.listStudy(ev,x).value.every(v=>v.color==='green'&&v.note==='Revisão'&&v.tag==='prova'));
 assert.equal(svc.addStudy(ev,x,{...mark,type:'arrow',quote:'',anchor:{...rect,points:[[.15,.22],[.9,.9]]}}).ok,false);
 assert.equal(svc.addStudy(ev,x,{...mark,type:'note',quote:''}).ok,false);
 assert.equal(svc.addStudy(ev,x,{...mark,type:'freehand',quote:'',anchor:{...rect,points:Array(257).fill([.2,.3])}}).ok,false);
 }finally{db.close();}
});
test('migração SQLite v1 para v3 preserva marcações e preferências, com backup verificável',async()=>{
 const {DatabaseSync}=require('node:sqlite');const dir=await fs.mkdtemp(path.join(os.tmpdir(),'mr-v1-migration-'));let db,raw,backup;
 try{
 const file=path.join(dir,'previous.sqlite');raw=new DatabaseSync(file);
 raw.exec(`CREATE TABLE preferences (key TEXT PRIMARY KEY,value TEXT NOT NULL) STRICT;
 CREATE TABLE documents (id TEXT PRIMARY KEY,fingerprint TEXT NOT NULL UNIQUE,title TEXT NOT NULL,format TEXT NOT NULL,created_at TEXT NOT NULL) STRICT;
 CREATE TABLE annotations (id TEXT PRIMARY KEY,doc_id TEXT NOT NULL REFERENCES documents(id),type TEXT NOT NULL CHECK(type IN ('highlight','underline')),color TEXT NOT NULL,page INTEGER NOT NULL,anchor TEXT NOT NULL,quote TEXT NOT NULL,note TEXT NOT NULL,tag TEXT NOT NULL,y REAL NOT NULL,x REAL NOT NULL,created_at TEXT NOT NULL) STRICT;
 CREATE INDEX annotations_doc_page ON annotations(doc_id,page,y,x,id);
 PRAGMA user_version=1;`);
 const doc='11111111-1111-1111-1111-111111111111',id='22222222-2222-2222-2222-222222222222';
 raw.prepare('INSERT INTO documents VALUES(?,?,?,?,?)').run(doc,'a'.repeat(64),'PDF','pdf','2026-11-27');
 raw.prepare('INSERT INTO annotations VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(id,doc,'highlight','yellow',1,JSON.stringify(mark.anchor),'Trecho antigo','nota','tag',.2,.1,'2026-11-27');
 raw.prepare('INSERT INTO preferences VALUES(?,?)').run('pdf.dir','pasta anterior');raw.close();raw=null;
 db=openStore(file);assert.equal(db.getPdfDirectory(),'pasta anterior');assert.equal(db.listAnnotations(doc)[0].id,id);
 assert.equal(db.listAnnotations(doc)[0].quote,'Trecho antigo');assert.equal(db.integrity(),true);
 assert.ok(db.addAnnotation({documentId:doc,type:'note',color:'pink',anchor:mark.anchor,quote:'',note:'Nova',tag:''}));db.close();db=null;
 const files=(await fs.readdir(dir)).filter(n=>n.includes('.pre-v2-'));assert.equal(files.length,1);
 backup=new DatabaseSync(path.join(dir,files[0]));assert.equal(backup.prepare('PRAGMA user_version').get().user_version,1);assert.equal(backup.prepare('SELECT count(*) n FROM annotations').get().n,1);backup.close();backup=null;
 db=openStore(file);assert.equal(db.listAnnotations(doc).length,2);assert.equal((await fs.readdir(dir)).filter(n=>n.includes('.pre-v2-')).length,1);
 }finally{raw?.close();db?.close();backup?.close();await fs.rm(dir,{recursive:true,force:true});}
});
const {normalizeFreeText,textAnchor,textMatrix,textOrigin,freeTextRgb}=require('../src/modules/pdf/free-text-model.ts');
const measure=(line,size)=>line.length*size*.5;
test('texto livre normaliza português e quebras de linha e rejeita limites incompatíveis com Helvetica',()=>{
 assert.equal(normalizeFreeText('  Ação\r\nRevisão  '),'Ação\nRevisão');
 for(const bad of ['', 'a'.repeat(1001), Array(21).fill('a').join('\n'), '😀','a\tb'])assert.throws(()=>normalizeFreeText(bad));
});
test('caixa de texto cabe na página e mantém origem canônica',()=>{
 const a=textAnchor(2,[.99,.99],[200,100],14,'Ação\nRevisão',measure);
 assert.equal(a.page,2);assert.equal(a.fontSize,14);assert.equal(a.rects[0][2],1);assert.equal(a.rects[0][3],1);
 assert.throws(()=>textAnchor(1,[0,0],[20,20],48,'Texto',measure));
 assert.throws(()=>textAnchor(1,[0,0],[200,100],49,'Texto',measure));
 near(textMatrix(geometry(2)),[2,0,0,2,0,0]);near(textMatrix(geometry(2,90)),[0,2,-2,0,200,0]);
 near(textOrigin({rects:[[.1,.2,.3,.4]]},geometry()),[20,20]);assert.deepEqual(freeTextRgb('red'),[185,28,28]);
});
test('texto livre IPC: criação, edição, limites, isolamento, exclusão e regressão',async()=>{
 const db=openStore(':memory:');try{
 const {svc,ev}=fixture(db,[a,b]);const r=await svc.openDocuments(ev,2,'all');const [x,y]=r.value.files.map(f=>f.id);
 const quote='Ação\nRevisão',anchor=textAnchor(1,[.1,.2],[612,792],14,quote,measure);
 const value={type:'freetext',color:'black',anchor,quote};
 assert.equal(svc.addStudy(ev,x,{...mark,color:'red'}).ok,false);
 for(const invalid of [{...value,quote:'😀'},{...value,anchor:{...anchor,fontSize:49}},{...value,anchor:{...anchor,pageSize:[0,792]}},{...value,color:'white'}])assert.equal(svc.addStudy(ev,x,invalid).ok,false);
 const old=svc.addStudy(ev,x,mark);assert.equal(old.ok,true);
 const out=svc.addStudy(ev,x,value);assert.equal(out.ok,true,JSON.stringify(out));
 const edited={note:'Comentário',tag:'Estudo',color:'red',quote:'Correção',anchor:textAnchor(1,[.1,.2],[612,792],24,'Correção',measure)};
 assert.equal(svc.updateStudy(ev,y,out.value,edited).value,false);
 assert.equal(svc.updateStudy(ev,x,out.value,{...edited,anchor:{...edited.anchor,page:2}}).ok,false);
 assert.equal(svc.updateStudy(ev,x,out.value,edited).value,true);
 const rows=svc.listStudy(ev,x).value;assert.equal(rows.find(v=>v.id===out.value).quote,'Correção');assert.equal(rows.find(v=>v.id===old.value).quote,mark.quote);
 assert.equal(svc.removeStudy(ev,x,out.value).value,true);assert.equal(svc.listStudy(ev,x).value.length,1);
 }finally{db.close();}
});
test('migração v2 para v3 conserva dados e cria backup antes de permitir texto livre',async()=>{
 const {DatabaseSync}=require('node:sqlite');const dir=await fs.mkdtemp(path.join(os.tmpdir(),'mr-v2-migration-'));let db,raw,backup;
 try{
 const file=path.join(dir,'previous.sqlite');raw=new DatabaseSync(file);
 raw.exec(`CREATE TABLE preferences(key TEXT PRIMARY KEY,value TEXT NOT NULL) STRICT;
 CREATE TABLE documents(id TEXT PRIMARY KEY,fingerprint TEXT NOT NULL UNIQUE,title TEXT NOT NULL,format TEXT NOT NULL,created_at TEXT NOT NULL) STRICT;
 CREATE TABLE annotations(id TEXT PRIMARY KEY,doc_id TEXT NOT NULL REFERENCES documents(id),type TEXT NOT NULL CHECK(type IN ('highlight','underline','strikeout','freehand','arrow','rectangle','ellipse','note')),color TEXT NOT NULL,page INTEGER NOT NULL,anchor TEXT NOT NULL,quote TEXT NOT NULL,note TEXT NOT NULL,tag TEXT NOT NULL,y REAL NOT NULL,x REAL NOT NULL,created_at TEXT NOT NULL) STRICT;
 CREATE INDEX annotations_doc_page ON annotations(doc_id,page,y,x,id); PRAGMA user_version=2;`);
 const doc='11111111-1111-1111-1111-111111111111',id='22222222-2222-2222-2222-222222222222';
 raw.prepare('INSERT INTO documents VALUES(?,?,?,?,?)').run(doc,'a'.repeat(64),'PDF','pdf','2026-11-27');
 raw.prepare('INSERT INTO annotations VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(id,doc,'note','green',1,JSON.stringify(mark.anchor),'','Nota anterior','tag',.2,.1,'2026-11-27');
 raw.prepare('INSERT INTO preferences VALUES(?,?)').run('pdf.dir','pasta anterior');raw.close();raw=null;
 db=openStore(file);assert.equal(db.getPdfDirectory(),'pasta anterior');assert.equal(db.listAnnotations(doc)[0].note,'Nota anterior');
 db.addAnnotation({documentId:doc,type:'freetext',color:'black',anchor:textAnchor(1,[.2,.3],[612,792],14,'Ação',measure),quote:'Ação',note:'',tag:''});db.close();db=null;
 const files=(await fs.readdir(dir)).filter(n=>n.includes('.pre-v3-'));assert.equal(files.length,1);
 backup=new DatabaseSync(path.join(dir,files[0]));assert.equal(backup.prepare('PRAGMA user_version').get().user_version,2);assert.equal(backup.prepare('SELECT count(*) n FROM annotations').get().n,1);backup.close();backup=null;
 db=openStore(file);assert.equal(db.listAnnotations(doc).length,2);assert.equal(db.listAnnotations(doc).find(v=>v.type==='freetext').quote,'Ação');assert.equal(db.integrity(),true);
 }finally{raw?.close();db?.close();backup?.close();await fs.rm(dir,{recursive:true,force:true});}
});
const {canonicalRectFromDisplay,defaultImageRect,moveDisplayRect,resizeDisplayRect,dataUrlToBytes}=require('../src/modules/pdf/image-annotation.ts');
const SAMPLE_PNG='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
test('imagem anotada em PDF: posicionamento, movimentação, redimensionamento e rotação',()=>{
 const r=defaultImageRect(400,200,600,800,[0.5,0.5]);
 assert.ok(r[0]>=0&&r[1]>=0&&r[2]<=1&&r[3]<=1);
 assert.ok(Math.abs(((r[2]-r[0])*600)/((r[3]-r[1])*800)-2)<1e-6);
 const moved=moveDisplayRect([0.2,0.2,0.5,0.5],0.7,-0.4);
 near(moved,[0.7,0,1,0.3]);
 const kept=resizeDisplayRect([0.2,0.2,0.6,0.4],'se',0.2,0.05,true,500,500);
 assert.ok(Math.abs(((kept[2]-kept[0])/(kept[3]-kept[1]))-2)<1e-6);
 assert.ok(Math.abs(kept[0]-0.2)<1e-8&&Math.abs(kept[1]-0.2)<1e-8);
 const free=resizeDisplayRect([0.2,0.2,0.6,0.4],'e',0.1,0.3,false,500,500);
 near(free,[0.2,0.2,0.7,0.4]);
 const g90=geometry(1,90),disp=displayRect([0.2,0.3,0.6,0.5],g90);
 near(canonicalRectFromDisplay(disp,g90),[0.2,0.3,0.6,0.5]);
 const decoded=dataUrlToBytes(SAMPLE_PNG);assert.equal(decoded.mime,'image/png');assert.equal(decoded.bytes[0],137);
 assert.throws(()=>dataUrlToBytes('data:image/svg+xml;base64,PHN2Zz4='));
});
test('imagem anotada IPC e SQLite: inserção, mover/redimensionar, persistência, caderno e exclusão sem alterar schema 4',async()=>{
 const {DatabaseSync}=require('node:sqlite');const dir=await fs.mkdtemp(path.join(os.tmpdir(),'mr-img-study-'));let db;
 try{
  const dbPath=path.join(dir,'study.sqlite');db=openStore(dbPath);
  let {svc,ev}=fixture(db,[a,b]);const r=await svc.openDocuments(ev,2,'all');const [x,y]=r.value.files.map(f=>f.id);
  const bad=svc.addStudy(ev,x,{type:'image',color:'yellow',anchor:{page:1,rects:[[0.1,0.1,0.4,0.4]],image:'data:image/png;base64,bm90LXBuZw==',imageSize:[1,1]},quote:'Falsa'});
  assert.equal(bad.ok,false);
  const added=svc.addStudy(ev,x,{type:'image',color:'blue',anchor:{page:1,rects:[[0.1,0.1,0.4,0.4]],image:SAMPLE_PNG,imageSize:[1,1]},quote:'Capa.png'});
  assert.equal(added.ok,true);
  assert.equal(svc.updateStudy(ev,y,added.value,{color:'green',note:'Outro',tag:''}).value,false);
  const moved=svc.updateStudy(ev,x,added.value,{color:'green',note:'Capa principal',tag:'capa',anchor:{page:1,rects:[[0.25,0.3,0.65,0.7]]}});
  assert.equal(moved.ok,true);assert.equal(moved.value,true);
  const rows=svc.listStudy(ev,x).value;assert.equal(rows.length,1);assert.equal(rows[0].type,'image');
  near(rows[0].anchor.rects[0],[0.25,0.3,0.65,0.7]);assert.equal(rows[0].anchor.image,SAMPLE_PNG);
  assert.equal(rows[0].note,'Capa principal');assert.equal(rows[0].tag,'capa');
  assert.equal(db.notebookRows(2000).some(row=>row.id===added.value&&row.type==='image'),true);
  db.close();db=null;
  const raw=new DatabaseSync(dbPath);assert.equal(raw.prepare('PRAGMA user_version').get().user_version,4);raw.close();
  db=openStore(dbPath);({svc,ev}=fixture(db,[a]));const re=await svc.openDocuments(ev,1,'all');const x2=re.value.files[0].id;
  assert.equal(svc.listStudy(ev,x2).value.length,1);
  assert.equal(svc.removeStudy(ev,x2,added.value).value,true);
  assert.equal(svc.listStudy(ev,x2).value.length,0);
 }finally{db?.close();await fs.rm(dir,{recursive:true,force:true});}
});
