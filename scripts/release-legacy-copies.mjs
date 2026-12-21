// Copies each installer without a language in <dir> under the names older versions look for (`-EN-`, `-ES-`), into
// <dir>/legacy/, and lists them. Release installers carry no card pictures and serve every language (#1486), but the
// updaters and Install for Steam scripts of v1.9.0 and earlier only take a file named in their own language. The
// release workflow runs it once every installer is up and attaches the copies.
//
//   node scripts/release-legacy-copies.mjs <dir>

import fs from "node:fs";
import path from "node:path";
import { legacyAssetNames } from "./lib/release-collector.mjs";

const dir = process.argv[2];
if (!dir || !fs.existsSync(dir)) {
  console.error("Usage: node scripts/release-legacy-copies.mjs <dir>");
  process.exit(1);
}
const out = path.join(dir, "legacy");
fs.mkdirSync(out, { recursive: true });
let copies = 0;
for (const name of fs.readdirSync(dir).sort()) {
  const file = path.join(dir, name);
  if (!fs.statSync(file).isFile()) continue;
  for (const legacy of legacyAssetNames(name)) {
    fs.copyFileSync(file, path.join(out, legacy));
    console.log(`[release-legacy-copies] ${name} -> ${legacy}`);
    copies++;
  }
}
if (copies === 0) {
  console.error("[release-legacy-copies] No installer without a language to copy.");
  process.exit(1);
}
