// Schmale Brücke: mehr als das hier kann die Spielseite vom Rechner nicht benutzen.
const { contextBridge, ipcRenderer: ipc } = require('electron');
let msg = null, left = null, join = null;
ipc.on('msg', (_, id, s) => msg?.(id, s)); ipc.on('left', (_, id) => left?.(id)); ipc.on('join', (_, id) => join?.(id));
contextBridge.exposeInMainWorld('steam', {
  info: () => ipc.invoke('info'), create: max => ipc.invoke('create', max), join: id => ipc.invoke('join', String(id)), leave: () => ipc.send('leave'), invite: () => ipc.send('invite'),
  send: (id, s, rel) => ipc.send('send', String(id), String(s), !!rel), listen: (m, l) => { msg = m; left = l; }, onjoin: f => { join = f; }, pending: () => ipc.invoke('pending'),
  fullscreen: () => ipc.send('fullscreen'), quit: () => ipc.send('quit'),
});
