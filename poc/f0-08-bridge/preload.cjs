'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('marcialBridge',{
 run:req=>ipcRenderer.invoke('bridge:run',req),
 cancel:()=>ipcRenderer.invoke('bridge:cancel'),
 save:()=>ipcRenderer.invoke('bridge:save')
});
