const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('klipcutDesktop', {
  isElectron: true,
  platform: process.platform,
  checkForUpdates: (repo) => ipcRenderer.invoke('klipcut:check-update', repo),
  installUpdate: (downloadUrl) => ipcRenderer.invoke('klipcut:install-update', downloadUrl),
  onUpdateProgress: (cb) => {
    const handler = (_event, pct) => cb(pct);
    ipcRenderer.on('klipcut:update-progress', handler);
    return () => ipcRenderer.removeListener('klipcut:update-progress', handler);
  },
});
