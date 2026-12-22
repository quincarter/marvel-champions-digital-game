#!/usr/bin/env node
/**
 * Writes the all-media file of a card language (issue #1621): one file with every media pack the installed app would
 * download for that language, for Settings > Downloaded media > Add from a file. It is a STORE zip of the bundles' own
 * zips, each named `<sha256>.zip`, so the app checks and unpacks each exactly as it does a downloaded one, and a file made
 * for an older version still adds the packs that have not changed.
 *
 * Usage: node scripts/assets-all-media.mjs <en|es ...> [--out <folder>] [--list]
 *   --list  name the bundles and the size, download and write nothing
 *
 * The file is `marvel-champions-media-<lang>.mcmedia` (not `.zip`: some browsers unpack a zip as soon as it is
 * downloaded). This only writes files; the All-media files workflow (.github/workflows/all-media.yml, run by hand)
 * uploads them to the content repo's `all-media` release, which the app's Get the file button opens.
 */
import fs from "node:fs/promises";
import path from "node:path";
import {
  MAX_BUNDLE_BYTES,
  allMediaBundles,
  allMediaName,
  cacheDir,
  cachedZip,
  readManifest,
  writeZip,
} from "./lib/assets.mjs";

const root = path.resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const list = args.includes("--list");
const outAt = args.indexOf("--out");
const out = path.resolve(outAt >= 0 ? args[outAt + 1] : ".");
const langs = args.filter((a, i) => !a.startsWith("--") && (outAt < 0 || i !== outAt + 1));
if (langs.length === 0 || langs.some((l) => !/^[a-z]{2}$/.test(l))) {
  console.error("Usage: node scripts/assets-all-media.mjs <en|es ...> [--out <folder>] [--list]");
  process.exit(1);
}

const manifest = await readManifest(root);
for (const lang of langs) {
  const bundles = allMediaBundles(manifest, lang);
  const size = bundles.reduce((sum, b) => sum + b.size, 0);
  console.log(`[assets] ${allMediaName(lang)}: ${bundles.length} bundles, ${(size / 2 ** 20).toFixed(0)} MB`);
  if (list) {
    for (const b of bundles) console.log(`  ${b.name}`);
    continue;
  }
  for (const bundle of bundles) await cachedZip(manifest, bundle);
  await fs.mkdir(out, { recursive: true });
  const file = path.join(out, allMediaName(lang));
  const names = bundles.map((b) => `${b.sha256}.zip`);
  const written = await writeZip(path.join(cacheDir(), "zips"), names, file);
  if (written.size > MAX_BUNDLE_BYTES) {
    console.error(`[assets] ${allMediaName(lang)} passes GitHub's 2 GiB asset limit`);
    process.exit(1);
  }
  console.log(`[assets] wrote ${file}, sha256 ${written.sha256}`);
}
