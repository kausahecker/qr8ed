const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("deviceConnector", {
  getScrobblerStatus: () => ipcRenderer.invoke("get-scrobbler-status"),
  toggleScrobbler: () => ipcRenderer.invoke("toggle-scrobbler"),
  mediaControl: (action) => ipcRenderer.invoke("media-control", action),
  mediaStatus: () => ipcRenderer.invoke("media-status"),
  mediaTimestamp: () => ipcRenderer.invoke("media-timestamp"),
  mediaSeek: (positionSeconds) => ipcRenderer.invoke("media-seek", positionSeconds),
  mediaVolume: (level) => ipcRenderer.invoke("media-volume", level),
  getVolume: () => ipcRenderer.invoke("get-volume"),
  getActiveAudioDevice: () => ipcRenderer.invoke("get-active-audio-device"),
  getHostname: () => ipcRenderer.invoke("get-hostname"),
  platform: process.platform,
});
