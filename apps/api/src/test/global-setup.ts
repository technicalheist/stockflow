import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const apiDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export default async function globalSetup() {
  process.env.NODE_ENV = "test";
  const url = process.env.TEST_DATABASE_URL ?? "postgresql://stockflow:stockflow@localhost:5432/stockflow_test";
  const prismaBin = path.join(apiDir, "node_modules", ".bin", "prisma");
  execSync(`"${prismaBin}" db push --force-reset --skip-generate`, {
    cwd: apiDir,
    env: { ...process.env, DATABASE_URL: url },
    stdio: "pipe"
  });
  console.log("[test] database schema reset");
}