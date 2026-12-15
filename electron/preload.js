const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isDesktop: true,
  platform: process.platform,
  selectFolder: (options = {}) => ipcRenderer.invoke('vault:select-folder', options),
  openFolder: (folderPath) => ipcRenderer.invoke('vault:open-folder', folderPath),
  saveBackupFile: (payload) => ipcRenderer.invoke('vault:save-backup-file', payload),
  openBackupFile: () => ipcRenderer.invoke('vault:open-backup-file'),
  getDesktopInfo: () => ipcRenderer.invoke('app:get-info')
});
