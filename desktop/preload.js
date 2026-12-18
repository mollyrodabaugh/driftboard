const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('driftNative', {
  platform: process.platform,
  savePdf: (html, name) => ipcRenderer.invoke('save-pdf', html, name),
  getLibrary: () => ipcRenderer.invoke('library-get'),
  chooseLibrary: () => ipcRenderer.invoke('library-choose'),
  restart: () => ipcRenderer.invoke('restart-app'),
  pickImportFolder: () => ipcRenderer.invoke('import-pick'),
  listImportFolder: (root) => ipcRenderer.invoke('import-list', root),
  versions: () => ipcRenderer.invoke('app-version'),
  checkUpdates: () => ipcRenderer.invoke('update-check'),
  fetchUrl: (url) => ipcRenderer.invoke('fetch-url', url),
  onUpdateReady: (cb) => ipcRenderer.on('update-ready', (_e, v, notes) => cb(v, notes))
});
