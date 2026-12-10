#!/usr/bin/env node
/**
 * Builds the room server into one file, dist/room-server.mjs, that runs on Node 24 with nothing else installed: the
 * room logic from @mc/sync-worker and the `ws` library are bundled in. The game's version (the root package.json, or
 * MC_ROOM_SERVER_VERSION) is baked in, so `/health` reports the release the server was built from.
 *
 *   node scripts/build.mjs
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const DIR = fileURLToPath(new URL("..", import.meta.url));
const rootPkg = JSON.parse(readFileSync(join(DIR, "..", "..", "package.json"), "utf8"));
const version = process.env.MC_ROOM_SERVER_VERSION?.trim() || rootPkg.version;

await build({
  absWorkingDir: DIR,
  entryPoints: ["src/main.ts"],
  outfile: "dist/room-server.mjs",
  bundle: true,
  platform: "node",
  target: "node24",
  format: "esm",
  // ws loads these native speed-ups only when they are installed; the server runs without them.
  external: ["bufferutil", "utf-8-validate"],
  define: { __MC_ROOM_SERVER_VERSION__: JSON.stringify(version) },
  // ws is CommonJS: give the bundle a `require` for Node's own modules.
  banner: { js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);' },
  legalComments: "linked",
  logLevel: "info",
});
console.log(`room server ${version} built`);
