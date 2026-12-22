#!/usr/bin/env node
/**
 * Builds the room server into one file, dist/room-server.mjs, that runs on Node 24 with nothing else installed: the
 * room logic from @mc/sync-worker and the `ws` library are bundled in. The game's version (the root package.json, or
 * MC_ROOM_SERVER_VERSION) is baked in, so `/health` reports the release the server was built from.
 *
 * The admin panel (`@mc/room-admin`) is built first, by its own `build` script, and baked in as text, so the one file
 * stays all there is to run. From the repository root, both in order:
 *
 *   pnpm --filter "@mc/room-server..." build
 *
 * dist/room-server-native.mjs is the same server for the downloads that need no Docker (src/native-main.ts), which
 * scripts/native.mjs packs with a Node runtime.
 *
 * It also builds dist/lan-server.mjs, what the desktop app runs when a player hosts on their own network (src/lan-main.ts).
 * `node scripts/build.mjs --lan` builds only that.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { extname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const DIR = fileURLToPath(new URL("..", import.meta.url));
const rootPkg = JSON.parse(readFileSync(join(DIR, "..", "..", "package.json"), "utf8"));
const version = process.env.MC_ROOM_SERVER_VERSION?.trim() || rootPkg.version;

/** Where codes and accounts are confirmed (src/official-service.ts); empty in a build that names none. */
const service = process.env.MC_OFFICIAL_SERVICE_URL?.trim() ?? "";

const PANEL_DIR = join(DIR, "..", "room-admin", "dist");
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};

/** Every built file of the panel by the path it is served at (src/admin/panel.ts). */
function panelFiles() {
  if (!existsSync(join(PANEL_DIR, "index.html"))) {
    throw new Error('The admin panel is not built. Run: pnpm --filter "@mc/room-server..." build');
  }
  const files = readdirSync(PANEL_DIR, { recursive: true, withFileTypes: true }).filter(
    // The fonts' styles name a .woff too, for browsers from before the panel's script would run at all.
    (entry) => entry.isFile() && extname(entry.name) !== ".woff",
  );
  return Object.fromEntries(
    files.map((entry) => {
      const path = join(entry.parentPath, entry.name);
      const type = TYPES[extname(path)];
      if (!type) throw new Error(`No content type for the panel's ${path}`);
      return [
        `/${relative(PANEL_DIR, path).split(sep).join("/")}`,
        { type, base64: readFileSync(path).toString("base64") },
      ];
    }),
  );
}

const shared = {
  absWorkingDir: DIR,
  bundle: true,
  platform: "node",
  target: "node24",
  format: "esm",
  // ws loads these native speed-ups only when they are installed; the server runs without them.
  external: ["bufferutil", "utf-8-validate"],
  // ws is CommonJS: give the bundle a `require` for Node's own modules.
  banner: { js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);' },
  legalComments: "linked",
  logLevel: "info",
};
const define = {
  __MC_ROOM_SERVER_VERSION__: JSON.stringify(version),
  __MC_OFFICIAL_SERVICE_URL__: JSON.stringify(service),
};

// A LAN game's server for the desktop app (#956): no admin panel, so `--lan` builds it alone without one.
await build({ ...shared, entryPoints: ["src/lan-main.ts"], outfile: "dist/lan-server.mjs", define });
if (process.argv.includes("--lan")) process.exit(0);

const panel = JSON.stringify(panelFiles());
for (const [entry, outfile] of [
  ["src/main.ts", "dist/room-server.mjs"],
  ["src/native-main.ts", "dist/room-server-native.mjs"],
]) {
  await build({
    ...shared,
    entryPoints: [entry],
    outfile,
    define: { ...define, __MC_ROOM_ADMIN_PANEL__: panel },
  });
}
console.log(`room server ${version} built`);
