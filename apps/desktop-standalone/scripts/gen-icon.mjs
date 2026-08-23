import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const here = path.dirname(fileURLToPath(import.meta.url));
const svgPath = path.resolve(here, "../resources/icon.svg");
const pngPath = path.resolve(here, "../resources/icon.png");

const svg = readFileSync(svgPath);
const png = await sharp(svg).resize(1024, 1024).png().toBuffer();
writeFileSync(pngPath, png);
console.log(`icon: rasterized ${path.basename(svgPath)} → ${path.basename(pngPath)} (${png.length} bytes)`);