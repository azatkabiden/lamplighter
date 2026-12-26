const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('fonarHost', { postMessage: (message) => ipcRenderer.invoke('host', message) });
