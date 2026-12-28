// Gives the Film Club page a few desktop powers, nothing more.
const { contextBridge, ipcRenderer } = require('electron');

let fullscreen = false;
ipcRenderer.on('fullscreen-changed', (_e, on) => { fullscreen = !!on; });

contextBridge.exposeInMainWorld('filmclub', {
  isElectron: true,
  platform: process.platform,
  probe: (origin) => ipcRenderer.invoke('probe', origin),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  setFullscreen: (on) => ipcRenderer.invoke('fullscreen', on),
  toggleFullscreen: () => ipcRenderer.invoke('toggle-fullscreen'),
  isFullscreenNow: () => fullscreen,
  // keep the display awake while a video plays (released when it pauses, ends or the player closes)
  keepAwake: (on) => ipcRenderer.invoke('keep-awake', !!on),
  // menu and shortcut commands: 'settings' | 'search' | 'home'
  onCommand: (fn) => ipcRenderer.on('command', (_e, c) => fn(c)),
  // Escape pressed while focus is inside a player frame (the page itself can't see that key)
  onBack: (fn) => ipcRenderer.on('app-back', () => { if (document.activeElement?.tagName === 'IFRAME') fn(); }),
});
