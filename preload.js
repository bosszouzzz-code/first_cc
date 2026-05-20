const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  onTimerUpdate: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('timer-update', handler);
    return () => ipcRenderer.removeListener('timer-update', handler);
  },
  sendTimerUpdate: (data) => {
    ipcRenderer.send('timer-update', data);
  },
  sendPhaseComplete: (data) => {
    ipcRenderer.send('phase-complete', data);
  },
  sendAlwaysOnTop: (flag) => {
    ipcRenderer.send('set-always-on-top', flag);
  },
  onTrayAction: (callback) => {
    const handler = (_event, action) => callback(action);
    ipcRenderer.on('tray-action', handler);
    return () => ipcRenderer.removeListener('tray-action', handler);
  }
});
