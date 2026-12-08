const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("deviceConnector", {
  getScrobblerStatus: () => ipcRenderer.invoke("get-scrobbler-status"),
  toggleScrobbler: () => ipcRenderer.invoke("toggle-scrobbler"),
  mediaControl: (action) => ipcRenderer.invoke("media-control", action),
  platform: process.platform,
});
