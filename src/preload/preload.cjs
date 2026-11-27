'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('marcialReader',Object.freeze({
  loadPreferences:value=>ipcRenderer.invoke('mr:preferences:load',value),
  savePreferences:value=>ipcRenderer.invoke('mr:preferences:save',value),
  openDocuments:(slots,mode)=>ipcRenderer.invoke('mr:documents:open',slots,mode),
  loadEpubState:id=>ipcRenderer.invoke('mr:epub:load',id),
  saveEpubState:(id,state)=>ipcRenderer.invoke('mr:epub:save',id,state),
  openPdf:slots=>ipcRenderer.invoke('mr:pdf:open',slots),
  releasePdf:id=>ipcRenderer.invoke('mr:pdf:release',id)
}));
