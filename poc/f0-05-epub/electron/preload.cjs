const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('marcialEpub',{open:()=>ipcRenderer.invoke('epub:open')});
