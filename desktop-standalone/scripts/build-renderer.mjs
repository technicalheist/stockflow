import { cpSync, existsSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const webDist = path.resolve(here, "../../apps/web/dist");
const out = path.resolve(here, "../renderer");

if (!existsSync(webDist)) {
  console.error("apps/web/dist not found. Run `pnpm --filter @stockflow/web build` first.");
  process.exit(1);
}

rmSync(out, { recursive: true, force: true });
cpSync(webDist, out, { recursive: true });
console.log(`renderer: copied web build → ${out}`);