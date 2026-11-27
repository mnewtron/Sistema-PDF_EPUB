'use strict';
const {contextBridge,ipcRenderer,webUtils}=require('electron');
// Only an actual trusted OS drop creates a short-lived, one-use file grant.
let dropped=null;
window.addEventListener('dragover',e=>{e.preventDefault();},true);
window.addEventListener('drop',e=>{
 e.preventDefault();dropped=null;
 if(!e.isTrusted||!e.dataTransfer||e.dataTransfer.files.length<1||e.dataTransfer.files.length>64)return;
 try{
  const paths=Array.from(e.dataTransfer.files,f=>webUtils.getPathForFile(f));
  if(paths.every(Boolean))dropped={paths,expires:Date.now()+3000};
 }catch{}
},true);
contextBridge.exposeInMainWorld('marcialReader',Object.freeze({
  loadPreferences:value=>ipcRenderer.invoke('mr:preferences:load',value),
  savePreferences:value=>ipcRenderer.invoke('mr:preferences:save',value),
  openDocuments:(slots,mode)=>ipcRenderer.invoke('mr:documents:open',slots,mode),
  openDroppedDocuments:slots=>{const grant=dropped;dropped=null;return grant&&Date.now()<=grant.expires?ipcRenderer.invoke('mr:documents:drop',slots,grant.paths):Promise.resolve({ok:false,error:'Arraste arquivos reais do Explorador (até 64 por vez).'});},
  loadEpubState:id=>ipcRenderer.invoke('mr:epub:load',id),
  saveEpubState:(id,state)=>ipcRenderer.invoke('mr:epub:save',id,state),
  openPdf:slots=>ipcRenderer.invoke('mr:pdf:open',slots),
  listNotebook:filter=>ipcRenderer.invoke('mr:notebook:list',filter),
  exportNotebook:(filter,format)=>ipcRenderer.invoke('mr:notebook:export',filter,format),
  saveAnnotatedCopy:(id,bytes)=>ipcRenderer.invoke('mr:pdf:save-copy',id,bytes),
  printPdf:(id,job)=>ipcRenderer.invoke('mr:pdf:print',id,job),
  listStudy:id=>ipcRenderer.invoke('mr:study:list',id),
  addStudy:(id,data)=>ipcRenderer.invoke('mr:study:add',id,data),
  updateStudy:(id,mark,data)=>ipcRenderer.invoke('mr:study:update',id,mark,data),
  removeStudy:(id,mark)=>ipcRenderer.invoke('mr:study:remove',id,mark),
  releasePdf:id=>ipcRenderer.invoke('mr:pdf:release',id)
}));
