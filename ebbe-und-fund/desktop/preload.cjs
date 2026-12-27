// Schmale Brücke: mehr als das hier kann die Spielseite vom Rechner nicht benutzen.
const { contextBridge, ipcRenderer: ipc } = require('electron');
let msg = null, left = null, join = null;
ipc.on('msg', (_, id, s) => msg?.(id, s)); ipc.on('left', (_, id) => left?.(id)); ipc.on('join', (_, id) => join?.(id));
contextBridge.exposeInMainWorld('steam', {
  info: () => ipc.invoke('info'), create: max => ipc.invoke('create', max), join: id => ipc.invoke('join', String(id)), leave: () => ipc.send('leave'), invite: () => ipc.send('invite'),
  send: (id, s, rel) => ipc.send('send', String(id), String(s), !!rel), listen: (m, l) => { msg = m; left = l; }, onjoin: f => { join = f; }, pending: () => ipc.invoke('pending'),
  system: () => ipc.invoke('system'), tippen: (titel, text) => ipc.invoke('tippen', String(titel), String(text)), erfolge: (ids, lesen) => ipc.invoke('erfolge', ids.map(String), !!lesen),
  wolke: { lesen: () => ipc.invoke('wolke-lesen'), schreiben: text => ipc.invoke('wolke-schreiben', String(text)), loeschen: () => ipc.send('wolke-loeschen') },
  fullscreen: () => ipc.send('fullscreen'), quit: () => ipc.send('quit'),
});
