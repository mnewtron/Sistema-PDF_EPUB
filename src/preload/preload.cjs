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
  compareExport:report=>ipcRenderer.invoke('mr:compare:export',report),
  epubEditorPrepare:plan=>ipcRenderer.invoke('mr:epub-editor:prepare',plan),
  epubEditorCancel:()=>ipcRenderer.invoke('mr:epub-editor:cancel'),
  epubEditorSave:()=>ipcRenderer.invoke('mr:epub-editor:save'),
  structurePrepare:plan=>ipcRenderer.invoke('mr:structure:prepare',plan),
  structureCancel:()=>ipcRenderer.invoke('mr:structure:cancel'),
  structureSave:()=>ipcRenderer.invoke('mr:structure:save'),
  editorLabRun:job=>ipcRenderer.invoke('mr:editor-lab:run',job),
  editorLabCancel:()=>ipcRenderer.invoke('mr:editor-lab:cancel'),
  editorLabSave:()=>ipcRenderer.invoke('mr:editor-lab:save'),
  loadPreferences:value=>ipcRenderer.invoke('mr:preferences:load',value),
  savePreferences:value=>ipcRenderer.invoke('mr:preferences:save',value),
  openDocuments:(slots,mode)=>ipcRenderer.invoke('mr:documents:open',slots,mode),
  openDroppedDocuments:slots=>{const grant=dropped;dropped=null;return grant&&Date.now()<=grant.expires?ipcRenderer.invoke('mr:documents:drop',slots,grant.paths):Promise.resolve({ok:false,error:'Arraste arquivos reais do Explorador (até 64 por vez).'});},
  listEpubMarks:id=>ipcRenderer.invoke('mr:epub:marks:list',id),
  changeEpubMarks:(id,change)=>ipcRenderer.invoke('mr:epub:marks:change',id,change),
  loadEpubState:id=>ipcRenderer.invoke('mr:epub:load',id),
  saveEpubState:(id,state)=>ipcRenderer.invoke('mr:epub:save',id,state),
  openPdf:slots=>ipcRenderer.invoke('mr:pdf:open',slots),
  loadPdfView:id=>ipcRenderer.invoke('mr:pdf:view:load',id),
  savePdfView:(id,value)=>ipcRenderer.invoke('mr:pdf:view:save',id,value),
  recordReading:(id,pos,total)=>ipcRenderer.invoke('mr:reading:record',id,pos,total),
  listHistory:()=>ipcRenderer.invoke('mr:reading:list'),
  clearHistory:()=>ipcRenderer.invoke('mr:reading:clear'),
  openHistory:(slots,id)=>ipcRenderer.invoke('mr:reading:open',slots,id),
  choosePdfImages:()=>ipcRenderer.invoke('mr:pdf:choose-images'),
  readPdfImage:(grant,index)=>ipcRenderer.invoke('mr:pdf:read-image',grant,index),
  releasePdfImages:grant=>ipcRenderer.invoke('mr:pdf:release-images',grant),
  createImagePdf:job=>ipcRenderer.invoke('mr:pdf:create-images',job),
  createBlankPdf:options=>ipcRenderer.invoke('mr:pdf:create-blank',options),
  backupData:()=>ipcRenderer.invoke('mr:recovery:backup'),
  catalog:()=>ipcRenderer.invoke('mr:library:catalog'),
  listLibrary:()=>ipcRenderer.invoke('mr:library:list'),
  addLibrary:(id,metadata)=>ipcRenderer.invoke('mr:library:add',id,metadata),
  libraryOrganization:()=>ipcRenderer.invoke('mr:library:organization'),
  changeLibraryOrganization:change=>ipcRenderer.invoke('mr:library:organize',change),
  libraryMetadata:ids=>ipcRenderer.invoke('mr:library:metadata',ids),
  removeLibrary:id=>ipcRenderer.invoke('mr:library:remove',id),
  openLibrary:(slots,id)=>ipcRenderer.invoke('mr:library:open',slots,id),
  listNotebook:filter=>ipcRenderer.invoke('mr:notebook:list',filter),
  exportNotebook:(filter,format)=>ipcRenderer.invoke('mr:notebook:export',filter,format),
  saveOrganizedCopy:(id,bytes)=>ipcRenderer.invoke('mr:pdf:save-organized',id,bytes),
  saveAnnotatedCopy:(id,bytes)=>ipcRenderer.invoke('mr:pdf:save-copy',id,bytes),
  printPdf:(id,job)=>ipcRenderer.invoke('mr:pdf:print',id,job),
  listStudy:id=>ipcRenderer.invoke('mr:study:list',id),
  addStudy:(id,data)=>ipcRenderer.invoke('mr:study:add',id,data),
  updateStudy:(id,mark,data)=>ipcRenderer.invoke('mr:study:update',id,mark,data),
  removeStudy:(id,mark)=>ipcRenderer.invoke('mr:study:remove',id,mark),
  releasePdf:id=>ipcRenderer.invoke('mr:pdf:release',id)
}));
