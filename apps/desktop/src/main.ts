import { app, BrowserWindow, Menu, dialog, ipcMain, shell, type MenuItemConstructorOptions } from "electron";
import fs from "node:fs";
import path from "node:path";
import type http from "node:http";
import { createLocalServer } from "./proxy";

const DEV_SERVER_URL = "http://localhost:5173";
const DEFAULT_API_BASE = "http://127.0.0.1:4000/api";

interface AppConfig {
  apiBaseUrl: string;
}

let mainWindow: BrowserWindow | null = null;
let settingsWindow: BrowserWindow | null = null;
let localServer: http.Server | null = null;

app.setName("StockFlow");

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function configFile(): string {
  return path.join(app.getPath("userData"), "config.json");
}

function readConfig(): AppConfig {
  const defaults: AppConfig = { apiBaseUrl: DEFAULT_API_BASE };
  try {
    return { ...defaults, ...(JSON.parse(fs.readFileSync(configFile(), "utf8")) as Partial<AppConfig>) };
  } catch {
    return defaults;
  }
}

function writeConfig(cfg: AppConfig) {
  fs.mkdirSync(path.dirname(configFile()), { recursive: true });
  fs.writeFileSync(configFile(), JSON.stringify(cfg, null, 2));
}

function isUsableApiUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function startLocalServer(): Promise<number> {
  if (localServer) {
    const addr = localServer.address();
    if (addr && typeof addr === "object") return Promise.resolve(addr.port);
  }
  localServer = createLocalServer({
    staticDir: path.join(__dirname, "..", "renderer"),
    getApiBaseUrl: () => readConfig().apiBaseUrl
  });
  return new Promise((resolve, reject) => {
    localServer!.once("error", reject);
    localServer!.listen(0, "127.0.0.1", () => {
      const addr = localServer!.address();
      resolve(typeof addr === "object" && addr ? addr.port : 0);
    });
  });
}

async function createMainWindow(): Promise<void> {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 640,
    title: "StockFlow",
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.once("ready-to-show", () => mainWindow?.show());
  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("http://") || url.startsWith("https://")) void shell.openExternal(url);
    return { action: "deny" };
  });

  if (app.isPackaged || process.env.STOCKFLOW_LOCAL_SERVER === "1") {
    const port = await startLocalServer();
    await mainWindow.loadURL(`http://127.0.0.1:${port}`);
  } else {
    await mainWindow.loadURL(DEV_SERVER_URL);
  }
}

function openSettingsWindow(): void {
  if (settingsWindow) {
    settingsWindow.focus();
    return;
  }

  settingsWindow = new BrowserWindow({
    width: 480,
    height: 320,
    resizable: false,
    minimizable: false,
    maximizable: false,
    title: "Connection settings",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  settingsWindow.setMenuBarVisibility(false);
  settingsWindow.on("closed", () => {
    settingsWindow = null;
  });

  const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Connection settings</title>
    <style>
      body { font-family: system-ui, sans-serif; padding: 24px; color: #0f172a; }
      h1 { font-size: 18px; margin: 0 0 6px; }
      p { font-size: 13px; color: #475569; margin: 0 0 16px; }
      label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px; }
      input { width: 100%; box-sizing: border-box; padding: 10px 12px; font-size: 14px;
              border: 1px solid #cbd5e1; border-radius: 8px; }
      .actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 20px; }
      button { padding: 8px 16px; font-size: 14px; border-radius: 8px; cursor: pointer; }
      #save { background: #2563eb; color: #fff; border: 1px solid #2563eb; }
      #cancel { background: #fff; color: #334155; border: 1px solid #cbd5e1; }
      #status { font-size: 12px; color: #16a34a; margin-top: 12px; }
    </style>
  </head>
  <body>
    <h1>API server</h1>
    <p>Base URL of the StockFlow API. The default points to the local API on your machine (http://127.0.0.1:4000/api). The app reloads after saving.</p>
    <label for="url">API base URL</label>
    <input id="url" type="url" placeholder="http://127.0.0.1:4000/api" spellcheck="false" />
    <div class="actions">
      <button id="cancel">Cancel</button>
      <button id="save">Save &amp; reload</button>
    </div>
    <div id="status"></div>
    <script>
      const input = document.getElementById("url");
      const status = document.getElementById("status");
      window.stockflow.getConfig().then((cfg) => { input.value = cfg.apiBaseUrl; input.focus(); });
      document.getElementById("cancel").onclick = () => window.close();
      document.getElementById("save").onclick = async () => {
        status.textContent = "";
        const result = await window.stockflow.setApiBaseUrl(input.value.trim());
        if (!result.ok) status.textContent = result.error;
      };
    </script>
  </body>
</html>`;

  void settingsWindow.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(html));
}

function showAbout(): void {
  void dialog.showMessageBox({
    type: "info",
    title: "About StockFlow",
    message: `StockFlow ${app.getVersion()}`,
    detail: `Electron ${process.versions.electron} · Chromium ${process.versions.chrome} · Node ${process.versions.node}\nAPI: ${readConfig().apiBaseUrl}`
  });
}

function buildMenu(): void {
  const isMac = process.platform === "darwin";
  const template: MenuItemConstructorOptions[] = [
    ...(isMac ? [{ role: "appMenu" as const }] : []),
    {
      label: "File",
      submenu: [
        { label: "Connection settings…", click: openSettingsWindow },
        { type: "separator" },
        isMac ? { role: "close" as const } : { role: "quit" as const }
      ]
    },
    {
      label: "Edit",
      submenu: [
        { role: "undo" },
        { role: "redo" },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        { role: "selectAll" }
      ]
    },
    {
      label: "View",
      submenu: [
        { role: "reload" },
        { role: "toggleDevTools" },
        { type: "separator" },
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" }
      ]
    },
    {
      label: "Help",
      submenu: [{ label: "About StockFlow", click: showAbout }]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(async () => {
  ipcMain.handle("config:get", () => readConfig());

  ipcMain.handle("config:set", (_event, cfg: { apiBaseUrl?: string }) => {
    const apiBaseUrl = (cfg?.apiBaseUrl ?? "").trim().replace(/\/+$/, "");
    if (!isUsableApiUrl(apiBaseUrl)) {
      return { ok: false, error: "Invalid URL. Use http(s)://host/api" };
    }
    writeConfig({ apiBaseUrl });
    settingsWindow?.close();
    mainWindow?.reload();
    return { ok: true };
  });

  buildMenu();
  await createMainWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) void createMainWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});