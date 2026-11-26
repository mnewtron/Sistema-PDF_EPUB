const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('marcial', { openPdf: () => ipcRenderer.invoke('pdf:open') });
