import { cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../..");
const require = createRequire(import.meta.url);

const apiSrc = path.join(root, "apps/api/src");
const apiSchema = path.join(root, "apps/api/prisma/schema.prisma");
const sharedDist = path.join(root, "packages/shared/dist");
const sharedPkg = path.join(root, "packages/shared/package.json");

const outApi = path.resolve(here, "../vendor/api");
const outShared = path.resolve(here, "../vendor/shared");
const outSchema = path.resolve(here, "../prisma/schema.sqlite.prisma");

function mustReplace(text, oldStr, newStr, label) {
  if (!text.includes(oldStr)) {
    throw new Error(`vendor.mjs: could not find ${label} — apps/api source changed, update vendor.mjs`);
  }
  return text.replace(oldStr, newStr);
}

function transformSchema(src) {
  let text = readFileSync(src, "utf8");

  text = mustReplace(text, 'provider = "mongodb"', 'provider = "sqlite"', "mongodb provider");
  text = mustReplace(text, 'url      = env("MONGODB_URL")', 'url      = env("DATABASE_URL")', "mongodb url");
  text = text.replace(
    /generator client \{[\s\S]*?\n\}/,
    [
      'generator client {',
      '  provider = "prisma-client-js"',
      '  output      = "../generated/client"',
      '  moduleFormat = "cjs"',
      '  binaryTargets = ["native", "windows", "darwin", "darwin-arm64", "debian-openssl-1.1.x", "debian-openssl-3.0.x"]',
      "}"
    ].join("\n")
  );
  text = text.replaceAll(' @map("_id")', "");
  text = text.replaceAll(" @db.Timestamptz", "");

  // Multi-business standalone app: invoices must be unique per business, not
  // globally (the cloud API is single-business-per-deployment; local apps can
  // host demo data + a registered business side by side).
  text = mustReplace(
    text,
    '  number      String   @unique\n',
    '  number      String\n',
    "Invoice number global unique"
  );
  text = mustReplace(
    text,
    '  series   InvoiceSeries? @relation(fields: [seriesId], references: [id])\n\n  @@index([businessId, issuedAt])',
    '  series   InvoiceSeries? @relation(fields: [seriesId], references: [id])\n\n  @@unique([businessId, number])\n  @@index([businessId, issuedAt])',
    "Invoice businessId+number unique"
  );

  return text;
}

function stripPostgresRawQueries(src) {
  // The cloud API moved to MongoDB; there are no Postgres raw queries left to
  // strip for the SQLite desktop build.
  return readFileSync(src, "utf8");
}

function pointPrismaAtGeneratedClient(src) {
  let text = readFileSync(src, "utf8");
  text = mustReplace(
    text,
    'import { PrismaClient } from "@prisma/client";',
    'import { PrismaClient } from "../../../generated/client/index.js";',
    "prisma client import (lib/prisma.ts)"
  );
  return text;
}

function stripPointlessConstAssertions(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) stripPointlessConstAssertions(p);
    else if (entry.name.endsWith(".ts")) {
      let text = readFileSync(p, "utf8");
      const original = text;
      text = text.replaceAll("contains: search as const", "contains: search");
      if (text !== original) writeFileSync(p, text);
    }
  }
}

function stripPostgresOnlyFilters(dir) {
  const files = [];
  const walk = (d) => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, entry.name);
      if (entry.isDirectory()) walk(p);
      else if (entry.name.endsWith(".ts")) files.push(p);
    }
  };
  walk(dir);

  for (const file of files) {
    let text = readFileSync(file, "utf8");
    const original = text;
    // `mode: "insensitive"` is Postgres-only; SQLite LIKE is already ASCII case-insensitive.
    text = text.replaceAll(`, mode: "insensitive"`, "").replaceAll(`, mode: 'insensitive'`, "");
    if (text !== original) writeFileSync(file, text);
  }
}

function rewritePackageImports(dir, pkgName, targetFile) {
  const files = [];
  const walk = (d) => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, entry.name);
      if (entry.isDirectory()) walk(p);
      else if (entry.name.endsWith(".ts")) files.push(p);
    }
  };
  walk(dir);

  for (const file of files) {
    let text = readFileSync(file, "utf8");
    const original = text;
    text = text.replaceAll(
      new RegExp(`from "${pkgName}"`, "g"),
      () => {
        // Resolve against the COMPILED location (dist/vendor-api/...) so the
        // relative specifier is correct both at runtime (compiled) and at
        // typecheck time (source — same depth relative to the project root).
        const sourceRoot = path.resolve(here, "../vendor/api");
        const compiledRoot = path.resolve(here, "../dist/vendor-api");
        const compiledDir = file.startsWith(sourceRoot)
          ? compiledRoot + file.slice(sourceRoot.length)
          : path.dirname(file);
        const compiledDirname = path.dirname(compiledDir);
        const rel = path.relative(compiledDirname, path.resolve(here, targetFile));
        return `from "${rel.replaceAll(path.sep, "/")}"`;
      }
    );
    if (text !== original) {
      writeFileSync(file, text);
      console.log(`vendor: rewrote ${pkgName} import → ${targetFile} (${path.basename(file)})`);
    }
  }
}

function wrapJwtErrors(src) {
  let text = readFileSync(src, "utf8");
  text = mustReplace(
    text,
    [
      'import { SignJWT, jwtVerify } from "jose";',
      'import { env } from "../config/env.js";'
    ].join("\n"),
    [
      'import { SignJWT, jwtVerify } from "jose";',
      'import { env } from "../config/env.js";',
      'import { UnauthorizedError } from "./errors.js";'
    ].join("\n"),
    "UnauthorizedError import (lib/auth.ts)"
  );
  text = mustReplace(
    text,
    [
      "export async function verifyRefreshToken(token: string): Promise<RefreshTokenPayload> {",
      "  const { payload } = await jwtVerify(token, refreshSecret);",
      "  return payload as unknown as RefreshTokenPayload;",
      "}"
    ].join("\n"),
    [
      "export async function verifyRefreshToken(token: string): Promise<RefreshTokenPayload> {",
      "  try {",
      "    const { payload } = await jwtVerify(token, refreshSecret);",
      "    return payload as unknown as RefreshTokenPayload;",
      "  } catch {",
      "    // Invalid/expired/rotated tokens are an auth failure (401), not a server error.",
      "    throw new UnauthorizedError(\"Invalid or expired session\");",
      "  }",
      "}"
    ].join("\n"),
    "verifyRefreshToken error wrapping"
  );
  return text;
}

function stripAutoListen(src) {
  let text = readFileSync(src, "utf8");
  const marker = 'if (process.env.NODE_ENV !== "test") {';
  const idx = text.lastIndexOf(marker);
  if (idx === -1) {
    throw new Error("vendor.mjs: index.ts auto-listen block not found — apps/api source changed, update vendor.mjs");
  }
  return text.slice(0, idx).trimEnd() + "\n";
}

function swapArgon2ForScrypt(src) {
  let text = readFileSync(src, "utf8");

  text = mustReplace(
    text,
    'import argon2 from "argon2";',
    [
      'import { randomBytes, scrypt as _scrypt, timingSafeEqual } from "node:crypto";',
      'import { promisify } from "node:util";',
      "",
      "const scrypt = promisify(_scrypt);"
    ].join("\n"),
    "argon2 import"
  );

  text = mustReplace(
    text,
    [
      "export async function hashPassword(password: string): Promise<string> {",
      "  return argon2.hash(password, { type: argon2.argon2id });",
      "}",
      "",
      "export async function verifyPassword(hash: string, password: string): Promise<boolean> {",
      "  try {",
      "    return await argon2.verify(hash, password);",
      "  } catch {",
      "    return false;",
      "  }",
      "}"
    ].join("\n"),
    [
      "export async function hashPassword(password: string): Promise<string> {",
      "  const salt = randomBytes(16);",
      "  const hash = (await scrypt(password, salt, 64)) as Buffer;",
      "  return `scrypt:${salt.toString(\"hex\")}:${hash.toString(\"hex\")}`;",
      "}",
      "",
      "export async function verifyPassword(hash: string, password: string): Promise<boolean> {",
      "  try {",
      "    const [scheme, saltHex, hashHex] = hash.split(\":\");",
      "    if (scheme !== \"scrypt\" || !saltHex || !hashHex) return false;",
      "    const salt = Buffer.from(saltHex, \"hex\");",
      "    const expected = Buffer.from(hashHex, \"hex\");",
      "    const actual = (await scrypt(password, salt, expected.length)) as Buffer;",
      "    return timingSafeEqual(expected, actual);",
      "  } catch {",
      "    return false;",
      "  }",
      "}"
    ].join("\n"),
    "argon2 hash/verify functions"
  );

  return text;
}

function patchHealthCheck(src) {
  let text = readFileSync(src, "utf8");
  text = text.replaceAll("await prisma.$runCommandRaw({ ping: 1 });", "await prisma.$queryRaw`SELECT 1`;");
  return text;
}

function patchEmailFeatureKeys(outShared) {
  // Standalone app is offline — email notifications are disabled entirely.
  const jsPath = path.join(outShared, "constants.js");
  const dtsPath = path.join(outShared, "constants.d.ts");

  let js = readFileSync(jsPath, "utf8");
  const jsReplaced = js.replace(
    /export const EMAIL_FEATURE_KEYS = \[[\s\S]*?\n\];/,
    "export const EMAIL_FEATURE_KEYS = [];"
  );
  if (js === jsReplaced) {
    throw new Error("vendor.mjs: EMAIL_FEATURE_KEYS block not found in shared constants.js");
  }
  writeFileSync(jsPath, jsReplaced);

  let dts = readFileSync(dtsPath, "utf8");
  const dtsReplaced = dts.replace(
    /export declare const EMAIL_FEATURE_KEYS: readonly \[[\s\S]*?\];/,
    "export declare const EMAIL_FEATURE_KEYS: readonly [];"
  );
  if (dts === dtsReplaced) {
    throw new Error("vendor.mjs: EMAIL_FEATURE_KEYS declaration not found in shared constants.d.ts");
  }
  writeFileSync(dtsPath, dtsReplaced);

  console.log("vendor: EMAIL_FEATURE_KEYS emptied (standalone app is offline)");
}

// 1. Vendor the shared package (built dist + package.json with ESM exports)
rmSync(outShared, { recursive: true, force: true });
mkdirSync(outShared, { recursive: true });
cpSync(sharedDist, outShared, { recursive: true });
const sharedPkgJson = JSON.parse(readFileSync(sharedPkg, "utf8"));
sharedPkgJson.exports = {
  ".": { types: "./dist/index.d.ts", default: "./dist/index.js" },
  "./package.json": "./package.json"
};
writeFileSync(path.join(outShared, "package.json"), JSON.stringify(sharedPkgJson, null, 2) + "\n");
patchEmailFeatureKeys(outShared);
console.log("vendor: copied packages/shared → vendor/shared");

// 2. Vendor the API source with standalone patches
rmSync(outApi, { recursive: true, force: true });
mkdirSync(outApi, { recursive: true });
cpSync(apiSrc, outApi, {
  recursive: true,
  filter: (src) => !src.includes(".test.ts") && !src.includes(`${path.sep}test${path.sep}`)
});
writeFileSync(path.join(outApi, "index.ts"), stripAutoListen(path.join(outApi, "index.ts")));
writeFileSync(path.join(outApi, "lib/auth.ts"), swapArgon2ForScrypt(path.join(outApi, "lib/auth.ts")));
writeFileSync(path.join(outApi, "lib/auth.ts"), wrapJwtErrors(path.join(outApi, "lib/auth.ts")));
writeFileSync(path.join(outApi, "lib/inventory.ts"), stripPostgresRawQueries(path.join(outApi, "lib/inventory.ts")));
writeFileSync(path.join(outApi, "app.ts"), patchHealthCheck(path.join(outApi, "app.ts")));
writeFileSync(path.join(outApi, "package.json"), JSON.stringify({ type: "module" }, null, 2) + "\n");
stripPostgresOnlyFilters(outApi);
stripPointlessConstAssertions(outApi);
rewritePackageImports(outApi, "@prisma/client", "../generated/client/index.js");
rewritePackageImports(outApi, "@stockflow/shared", "../vendor/shared/index.js");
console.log("vendor: copied apps/api → vendor/api (auto-listen stripped, argon2 → scrypt, FOR UPDATE removed, insensitive mode stripped, prisma/shared → local paths)");

// 3. SQLite schema (transformed from the Postgres schema)
mkdirSync(path.dirname(outSchema), { recursive: true });
writeFileSync(outSchema, transformSchema(apiSchema));
console.log("vendor: wrote prisma/schema.sqlite.prisma");

// 4. SQLite DDL (executed directly on first run — no Prisma CLI needed at runtime)
const ddlOut = path.resolve(here, "../prisma/schema.sqlite.sql");
const prismaCli = require.resolve("prisma/build/index.js");
const diff = spawnSync(
  process.execPath,
  [prismaCli, "migrate", "diff", "--from-empty", "--to-schema-datamodel", outSchema, "--script"],
  { encoding: "utf8", timeout: 120_000 }
);
if (diff.status !== 0) {
  throw new Error(`vendor.mjs: prisma migrate diff failed:\n${diff.stderr ?? diff.stdout}`);
}
writeFileSync(ddlOut, diff.stdout);
console.log(`vendor: wrote prisma/schema.sqlite.sql (${diff.stdout.split("\n").length} lines)`);