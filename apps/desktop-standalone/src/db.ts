import fs from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { PrismaClient } from "../generated/client/index.js";

const { ROLE_PERMISSIONS, ROLES } = require("../vendor/shared/index.js") as {
  ROLE_PERMISSIONS: Record<string, string[]>;
  ROLES: Record<string, string>;
};

export interface InitDatabaseOptions {
  dbPath: string;
  ddlPath: string;
}

export function databaseNeedsInit(dbPath: string): boolean {
  return !fs.existsSync(dbPath);
}

export function initDatabase(opts: InitDatabaseOptions): void {
  const ddl = fs.readFileSync(opts.ddlPath, "utf8");
  const db = new DatabaseSync(opts.dbPath);
  try {
    db.exec(ddl);
  } finally {
    db.close();
  }
}

const SYSTEM_ROLES: { name: string; key: string }[] = [
  { name: "Administrator", key: ROLES.ADMINISTRATOR },
  { name: "Manager", key: ROLES.MANAGER },
  { name: "Billing Staff", key: ROLES.BILLING_STAFF },
  { name: "Inventory Staff", key: ROLES.INVENTORY_STAFF }
];

export async function seedSystemRoles(dbPath: string): Promise<void> {
  process.env.DATABASE_URL = `file:${dbPath}`;
  const prisma = new PrismaClient();
  try {
    await prisma.$transaction(async (tx) => {
      for (const role of SYSTEM_ROLES) {
        const existing = await tx.role.findFirst({ where: { name: role.name, isSystem: true } });
        if (existing) continue;
        await tx.role.create({
          data: {
            name: role.name,
            isSystem: true,
            permissions: { create: ROLE_PERMISSIONS[role.key].map((p) => ({ permission: p })) }
          }
        });
      }
    });
  } finally {
    await prisma.$disconnect();
  }
}