// Gives the Film Club page a few desktop powers, nothing more.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('filmclub', {
  isElectron: true,
  platform: process.platform,
  probe: (origin) => ipcRenderer.invoke('probe', origin),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  setFullscreen: (on) => ipcRenderer.invoke('fullscreen', on),
  // Escape pressed while focus is inside a player frame (the page itself can't see that key)
  onBack: (fn) => ipcRenderer.on('app-back', () => { if (document.activeElement?.tagName === 'IFRAME') fn(); }),
});
