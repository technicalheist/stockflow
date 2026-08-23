import fs from "node:fs";

function checkpointDatabase(dbPath: string): void {
  try {
    const { DatabaseSync } = require("node:sqlite") as {
      DatabaseSync?: new (path: string) => { exec: (sql: string) => unknown; close: () => void };
    };
    if (!DatabaseSync) return;
    const db = new DatabaseSync(dbPath);
    try {
      db.exec("PRAGMA wal_checkpoint(TRUNCATE)");
    } finally {
      db.close();
    }
  } catch {
    // checkpoint is best-effort; a plain copy still works
  }
}

export function backupDatabase(dbPath: string, dest: string): void {
  checkpointDatabase(dbPath);
  fs.copyFileSync(dbPath, dest);
  for (const suffix of ["-wal", "-shm"]) {
    const sidecar = dbPath + suffix;
    if (fs.existsSync(sidecar)) {
      fs.copyFileSync(sidecar, dest + suffix);
    }
  }
}

export function databaseSizeBytes(dbPath: string): number {
  try {
    return fs.statSync(dbPath).size;
  } catch {
    return 0;
  }
}