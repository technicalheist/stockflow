import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("stockflow", {
  getConfig: () => ipcRenderer.invoke("config:get"),
  setApiBaseUrl: (apiBaseUrl: string) => ipcRenderer.invoke("config:set", { apiBaseUrl }),
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node
  }
});