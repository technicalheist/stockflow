import { app, BrowserWindow, Menu, dialog, ipcMain, shell, type MenuItemConstructorOptions } from "electron";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type http from "node:http";
import { createLocalServer } from "./proxy";
import { startEmbeddedServer, type EmbeddedServerRuntime } from "./embedded-server";
import { databaseNeedsInit, initDatabase, seedSystemRoles } from "./db";
import { seedDemoData } from "./demo-data";
import { backupDatabase, databaseSizeBytes } from "./backup";

interface AppConfig {
  jwtAccessSecret: string;
  jwtRefreshSecret: string;
}

let mainWindow: BrowserWindow | null = null;
let localServer: http.Server | null = null;
let embeddedServer: EmbeddedServerRuntime | null = null;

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

function userDataPath(...parts: string[]): string {
  return path.join(app.getPath("userData"), ...parts);
}

function configFile(): string {
  return userDataPath("config.json");
}

function readConfig(): AppConfig {
  const defaults: AppConfig = {
    jwtAccessSecret: crypto.randomBytes(32).toString("hex"),
    jwtRefreshSecret: crypto.randomBytes(32).toString("hex")
  };
  try {
    return { ...defaults, ...(JSON.parse(fs.readFileSync(configFile(), "utf8")) as Partial<AppConfig>) };
  } catch {
    return defaults;
  }
}

function writeConfig(cfg: AppConfig): void {
  fs.mkdirSync(path.dirname(configFile()), { recursive: true });
  fs.writeFileSync(configFile(), JSON.stringify(cfg, null, 2));
}

function dbFile(): string {
  return userDataPath("stockflow.db");
}

function schemaFile(): string {
  return path.join(__dirname, "..", "prisma", "schema.sqlite.sql");
}

function rendererDir(): string {
  return path.join(__dirname, "..", "renderer");
}

function ensureConfigPersisted(): AppConfig {
  const cfg = readConfig();
  if (!cfg.jwtAccessSecret || !cfg.jwtRefreshSecret) {
    writeConfig({
      jwtAccessSecret: crypto.randomBytes(32).toString("hex"),
      jwtRefreshSecret: crypto.randomBytes(32).toString("hex")
    });
    return readConfig();
  }
  return cfg;
}

function startLocalServer(apiPort: number): Promise<number> {
  if (localServer) {
    const addr = localServer.address();
    if (addr && typeof addr === "object") return Promise.resolve(addr.port);
  }
  localServer = createLocalServer({
    staticDir: rendererDir(),
    getApiBaseUrl: () => `http://127.0.0.1:${apiPort}/api`
  });
  return new Promise((resolve, reject) => {
    localServer!.once("error", reject);
    localServer!.listen(0, "127.0.0.1", () => {
      const addr = localServer!.address();
      resolve(typeof addr === "object" && addr ? addr.port : 0);
    });
  });
}

async function bootstrap(): Promise<void> {
  const config = ensureConfigPersisted();

  if (databaseNeedsInit(dbFile())) {
    initDatabase({ dbPath: dbFile(), ddlPath: schemaFile() });
  }

  await seedSystemRoles(dbFile());

  // Demo data for development only — packaged installs start clean via register.
  if (!app.isPackaged) {
    await seedDemoData(dbFile());
  }

  embeddedServer = await startEmbeddedServer({
    dbPath: dbFile(),
    jwtAccessSecret: config.jwtAccessSecret,
    jwtRefreshSecret: config.jwtRefreshSecret
  });

  const port = await startLocalServer(embeddedServer.port);
  await createMainWindow(port);
}

async function createMainWindow(port: number): Promise<void> {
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
    const origin = `http://127.0.0.1:${port}`;
    if (url.startsWith(origin)) {
      // Same-origin popups (export downloads via window.open) — open hidden so
      // the file download proceeds without flashing a blank window.
      return { action: "allow", overrideBrowserWindowOptions: { show: false } };
    }
    if (url.startsWith("http://") || url.startsWith("https://")) void shell.openExternal(url);
    return { action: "deny" };
  });

  await mainWindow.loadURL(`http://127.0.0.1:${port}`);
}

async function backupData(): Promise<void> {
  const stamp = new Date().toISOString().slice(0, 10);
  const options = {
    title: "Back up StockFlow data",
    defaultPath: `stockflow-backup-${stamp}.db`,
    filters: [{ name: "SQLite database", extensions: ["db"] }]
  };
  const result = mainWindow
    ? await dialog.showSaveDialog(mainWindow, options)
    : await dialog.showSaveDialog(options);
  if (result.canceled || !result.filePath) return;

  try {
    backupDatabase(dbFile(), result.filePath);
    const messageOptions = {
      type: "info" as const,
      title: "Backup complete",
      message: "Data backed up successfully.",
      detail: `Saved to:\n${result.filePath}\nSize: ${(databaseSizeBytes(result.filePath) / 1024 / 1024).toFixed(2)} MB`
    };
    if (mainWindow) await dialog.showMessageBox(mainWindow, messageOptions);
    else await dialog.showMessageBox(messageOptions);
  } catch (err) {
    const messageOptions = {
      type: "error" as const,
      title: "Backup failed",
      message: String(err)
    };
    if (mainWindow) await dialog.showMessageBox(mainWindow, messageOptions);
    else await dialog.showMessageBox(messageOptions);
  }
}

function showAbout(): void {
  const options = {
    type: "info" as const,
    title: "About StockFlow",
    message: `StockFlow ${app.getVersion()}`,
    detail: [
      `Electron ${process.versions.electron} · Chromium ${process.versions.chrome} · Node ${process.versions.node}`,
      `Data folder: ${app.getPath("userData")}`,
      `Database: ${dbFile()} (${(databaseSizeBytes(dbFile()) / 1024).toFixed(0)} KB)`
    ].join("\n")
  };
  if (mainWindow) void dialog.showMessageBox(mainWindow, options);
  else void dialog.showMessageBox(options);
}

function buildMenu(): void {
  const isMac = process.platform === "darwin";
  const template: MenuItemConstructorOptions[] = [
    ...(isMac ? [{ role: "appMenu" as const }] : []),
    {
      label: "File",
      submenu: [
        { label: "Back up data…", click: () => void backupData() },
        { label: "Open data folder", click: () => void shell.openPath(app.getPath("userData")) },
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
  ipcMain.handle("app:info", () => ({
    version: app.getVersion(),
    userData: app.getPath("userData"),
    dbPath: dbFile()
  }));

  buildMenu();

  try {
    await bootstrap();
  } catch (err) {
    console.error("[bootstrap] failed:", err);
    dialog.showErrorBox("StockFlow failed to start", String(err));
    app.quit();
  }

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0 && embeddedServer) {
      void startLocalServer(embeddedServer.port).then((port) => void createMainWindow(port));
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  embeddedServer?.close();
  localServer?.close();
});