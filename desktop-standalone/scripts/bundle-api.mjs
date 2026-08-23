import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

const result = spawnSync(
  process.execPath,
  [path.join(here, "../node_modules/typescript/bin/tsc"), "-p", path.join(here, "../tsconfig.vendor.json")],
  { stdio: "inherit" }
);

if (result.status !== 0) {
  console.error("bundle-api: vendored API compile failed");
  process.exit(result.status ?? 1);
}

writeFileSync(path.join(here, "../dist/vendor-api/package.json"), JSON.stringify({ type: "module" }, null, 2) + "\n");
console.log("bundle: compiled vendor/api → dist/vendor-api (ESM)");