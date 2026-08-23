import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const cli = require.resolve("prisma/build/index.js");
const schema = path.resolve(here, "../prisma/schema.sqlite.prisma");

const result = spawnSync(process.execPath, [cli, "generate", "--schema", schema], {
  env: process.env,
  stdio: "inherit"
});

process.exit(result.status ?? 1);