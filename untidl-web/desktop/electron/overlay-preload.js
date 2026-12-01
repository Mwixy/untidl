const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('overlay', {
  onData: (fn) => { ipcRenderer.on('overlay:data', (_e, d) => fn(d)); },
  onBubble: (fn) => { ipcRenderer.on('overlay:bubble', (_e, b) => fn(b)); },
  onCompose: (fn) => { ipcRenderer.on('overlay:compose', (_e, d) => fn(d)); },
  composeDone: (text) => ipcRenderer.send('overlay:compose-done', text),
  setInteractive: (on) => ipcRenderer.send('overlay:interactive', !!on),
  click: (action) => ipcRenderer.send('overlay:click', action),
});
