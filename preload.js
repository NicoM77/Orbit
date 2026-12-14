const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('orbit', {
  on: (channel, fn) => ipcRenderer.on(channel, (_, data) => fn(data)),
  send: (channel, data) => ipcRenderer.send(channel, data),
});
