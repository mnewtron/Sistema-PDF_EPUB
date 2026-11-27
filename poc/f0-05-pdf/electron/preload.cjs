const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('marcial', { openPdf: (slots, remainingBytes) => ipcRenderer.invoke('pdf:open', {slots, remainingBytes}) });
