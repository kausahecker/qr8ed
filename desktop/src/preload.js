const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("deviceConnector", {
  getScrobblerStatus: () => ipcRenderer.invoke("get-scrobbler-status"),
  toggleScrobbler: () => ipcRenderer.invoke("toggle-scrobbler"),
  platform: process.platform,
});
