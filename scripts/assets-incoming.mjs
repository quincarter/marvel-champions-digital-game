#!/usr/bin/env node
/**
 * The incoming/ folder: how media gets into the bundles from a pull request (issue #495). A contributor puts new or
 * changed files under incoming/ at the path they belong at (incoming/assets/card-art/bundles/cards/63001a.png,
 * incoming/music/scenarios/rhino/battle.mp3); reviewers see them in the diff, and `pnpm assets:fetch` and every CI
 * build lay them over the fetched bundles, so the preview shows them. After the merge, .github/workflows/
 * media-incoming.yml runs `--pack`, which uploads the bundles they join and opens a pull request with the new
 * manifest and an emptied incoming/ (its .gitkeep stays).
 *
 * Usage: node scripts/assets-incoming.mjs [--check | --preview | --place | --pack]
 *   --check  (default) list where each file goes; exit 1 if one has nowhere to go
 *   --preview  print what a pull request's native previews do about them, as workflow outputs (`previewMedia`)
 *   --place  copy them into place over what assets:fetch installed
 *   --pack   fetch the bundles they join, place them, pack and upload those bundles, then delete them from incoming/
 *
 * A derived bundle built from the bundles they join (card-art-es-fill, scripts/lib/assets.mjs) is packed with them, so
 * --pack fetches every bundle it is built from as well (all the English and Spanish card scans, for a card scan). With
 * nothing in incoming/, --pack still packs a derived bundle the manifest names but has never packed (no sha256): its
 * first upload, from a manual run of the Incoming media workflow.
 */
import fs from "node:fs/promises";
import path from "node:path";
import {
  INCOMING_DIR,
  dependentsOf,
  isDerived,
  listFiles,
  mapIncoming,
  placeIncoming,
  previewMedia,
  readManifest,
  readState,
  sourcesOf,
  writeState,
} from "./lib/assets.mjs";
import { run } from "./lib/run.mjs";

const root = path.resolve(import.meta.dirname, "..");
const mode = process.argv.includes("--pack") ? "pack" : process.argv.includes("--place") ? "place" : "check";

const manifest = await readManifest(root);
const rels = await listFiles(path.join(root, INCOMING_DIR));
if (process.argv.includes("--preview")) {
  const { full, note } = previewMedia(manifest, rels);
  console.log(`media_preview=${!full}\nmedia_note=${note}`);
  process.exit(0);
}
const { files, errors } = mapIncoming(manifest, rels);
for (const { rel, bundle } of files) console.log(`[incoming] ${rel} → ${bundle.name}`);
if (errors.length > 0) {
  console.error(errors.map((e) => `[incoming] ${e}`).join("\n"));
  process.exit(1);
}
// Derived bundles never packed yet: --pack gives them their first release.
const unpackedDerived = mode === "pack" ? manifest.bundles.filter((b) => isDerived(b) && !b.sha256) : [];
if (files.length === 0 && unpackedDerived.length === 0) {
  console.log("[incoming] nothing in incoming/");
  process.exit(0);
}
if (mode === "check") process.exit(0);

const bundles = [...new Set(files.map((f) => f.bundle.name))];
const derived = [...new Set([...dependentsOf(manifest, bundles), ...unpackedDerived])];
const sources = derived.flatMap((d) => sourcesOf(manifest, d).map((b) => b.name));
if (mode === "pack") node("scripts/assets-fetch.mjs", [...new Set([...bundles, ...sources])]);
await placeIncoming(root, files);
console.log(`[incoming] placed ${files.length} file(s)`);
if (mode === "place") process.exit(0);

// assets-pack adds the derived bundles built from these; one never packed is named outright.
node("scripts/assets-pack.mjs", [...bundles, ...unpackedDerived.map((b) => b.name), "--with-incoming"]);
for (const { rel } of files) await fs.rm(path.join(root, INCOMING_DIR, ...rel.split("/")));
// They are the bundles' own files now, not an overlay for the next fetch to take away.
const state = await readState(root);
for (const { rel } of files) delete state.incoming?.[rel];
await writeState(root, state);
await removeEmptyFolders(path.join(root, INCOMING_DIR), true);
console.log(`[incoming] packed ${[...bundles, ...derived.map((b) => b.name)].join(", ")} and emptied incoming/`);

function node(script, args) {
  const result = run(process.execPath, [script, ...args], { cwd: root });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

async function removeEmptyFolders(dir, keep) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) await removeEmptyFolders(path.join(dir, entry.name), false);
  }
  if (!keep && (await fs.readdir(dir)).length === 0) await fs.rmdir(dir);
}
