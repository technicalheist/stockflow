import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("stockflowDesktop", {
  getInfo: () => ipcRenderer.invoke("app:info")
});