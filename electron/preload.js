import { contextBridge, ipcRenderer } from "electron";
contextBridge.exposeInMainWorld("desktop", {
  readSettings: () => ipcRenderer.invoke("read-settings"),
  writeSettings: data => ipcRenderer.invoke("write-settings", data),
  saveWav: (name, bytes) => ipcRenderer.invoke("save-wav", name, bytes),
});
