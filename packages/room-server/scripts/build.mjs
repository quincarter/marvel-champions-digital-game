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
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { extname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const DIR = fileURLToPath(new URL("..", import.meta.url));
const rootPkg = JSON.parse(readFileSync(join(DIR, "..", "..", "package.json"), "utf8"));
const version = process.env.MC_ROOM_SERVER_VERSION?.trim() || rootPkg.version;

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
  define: {
    __MC_ROOM_SERVER_VERSION__: JSON.stringify(version),
    __MC_ROOM_ADMIN_PANEL__: JSON.stringify(panelFiles()),
  },
  // ws is CommonJS: give the bundle a `require` for Node's own modules.
  banner: { js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);' },
  legalComments: "linked",
  logLevel: "info",
});
console.log(`room server ${version} built`);
