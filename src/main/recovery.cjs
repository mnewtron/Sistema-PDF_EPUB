'use strict';
// Native save dialog only; destination is never accepted from the renderer.
const fs=require('node:fs'),path=require('node:path'),{DatabaseSync}=require('node:sqlite'),{authorized}=require('./preferences-ipc.cjs');
const MAX=256*1024*1024;
function verifyBackup(file){
 const size=fs.statSync(file).size;if(size<100||size>MAX)throw Error('Tamanho de backup inválido.');
 const db=new DatabaseSync(file,{readOnly:true,enableForeignKeyConstraints:true,allowExtension:false,timeout:2000});
 try{
  db.exec('PRAGMA trusted_schema=OFF;');
  if(db.prepare('PRAGMA user_version').get().user_version!==4||db.prepare('PRAGMA integrity_check').all().some(r=>r.integrity_check!=='ok')||db.prepare('PRAGMA foreign_key_check').all().length)throw Error('Integridade não confirmada.');
  const names=db.prepare("SELECT name,type FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%' AND type IN ('table','view','trigger') ORDER BY name").all();
  if(names.map(r=>r.name+':'+r.type).join(',')!=='annotations:table,documents:table,library:table,preferences:table')throw Error('Estrutura incompatível.');
  return size;
 }finally{db.close();}
}
function writeBackup(store,destination){
 if(typeof destination!=='string'||!path.isAbsolute(destination)||destination.startsWith('\\')||destination.startsWith('//')||path.extname(destination).toLowerCase()!=='.sqlite')throw Error('Destino inválido.');
 if(fs.existsSync(destination))throw Error('Arquivo já existe.');
 const dir=fs.mkdtempSync(path.join(path.dirname(destination),'.mr-backup-'));
 try{
  const staged=path.join(dir,'backup.sqlite');
  store.backupTo(staged);
  // Windows FlushFileBuffers requires a writable handle; r+ does not truncate.
  const bytes=verifyBackup(staged);const fd=fs.openSync(staged,'r+');try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
  fs.linkSync(staged,destination);return bytes;
 }finally{fs.rmSync(dir,{recursive:true,force:true,maxRetries:3,retryDelay:100});}
}
function createRecoveryService({dialog,getWindow,store}){
 let busy=false;
 return async(e,...args)=>{
  if(!authorized(e,getWindow())||args.length!==0)return {ok:false,error:'Origem ou solicitação inválida.'};
  if(busy)return {ok:false,error:'Backup já está em andamento.'};
  busy=true;
  try{
   const r=await dialog.showSaveDialog(getWindow(),{title:'Backup dos dados locais',defaultPath:'MarcialReader_'+new Date().toISOString().replace(/[:.]/g,'-')+'.sqlite',filters:[{name:'Banco SQLite',extensions:['sqlite']}]});
   if(r.canceled)return {ok:true,value:{canceled:true}};
   if(!authorized(e,getWindow()))return {ok:false,error:'Backup cancelado.'};
   const bytes=writeBackup(store,r.filePath);return {ok:true,value:{canceled:false,name:path.basename(r.filePath),bytes}};
  }catch(err){return {ok:false,error:err.code==='EEXIST'||err.message==='Arquivo já existe.'?'Escolha um novo nome. Nenhum arquivo existente será sobrescrito.':'Não foi possível criar e verificar o backup. Escolha uma pasta local com espaço e permissões.'};}
  finally{busy=false;}
 };
}
module.exports={writeBackup,verifyBackup,createRecoveryService};
