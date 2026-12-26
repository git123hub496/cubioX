const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cubioxOS', {
  isElectron: true,
  setVolume: (percent) => ipcRenderer.invoke('cubiox:setVolume', Number(percent)),
  setBrightness: (percent) => ipcRenderer.invoke('cubiox:setBrightness', Number(percent)),
  setWifi: (enabled) => ipcRenderer.invoke('cubiox:setWifi', Boolean(enabled)),
  setBluetooth: (enabled) => ipcRenderer.invoke('cubiox:setBluetooth', Boolean(enabled)),
  power: (action) => ipcRenderer.invoke('cubiox:power', String(action)),
  getSystemInfo: () => ipcRenderer.invoke('cubiox:getSystemInfo'),
});
