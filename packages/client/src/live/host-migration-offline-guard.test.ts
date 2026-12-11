import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Single player and offline play never load host migration (#884, docs/host-migration.md section 0). The modules below
 * belong to the live-room worker and the lazily loaded room screens; the boot path's static import graph (type-only
 * imports and `import()` excluded, as the bundler splits on `import()`) must not reach them.
 */
const SRC = new URL("../", import.meta.url).pathname.replace(/^\/(?=[A-Za-z]:\/)/, "").replace(/\/$/, "");

const HOST_MIGRATION_MODULES = [
  "live/host-takeover.ts",
  "live/room-host-fields.ts",
  "live/campaign-handover.ts",
  "live/epic-handoff.ts",
  "live/room-takeover-deps.ts",
  "view/host-handover-model.ts",
];

/** Boot entry, and the screens a player with no network reaches: Title, Setup and a local game's board and its Pause. */
const OFFLINE_ENTRIES = ["main.ts", "scenes/title.ts", "scenes/board.ts", "scenes/pause.ts"];

const STATIC_IMPORT = /^\s*(?:import|export)\s+(?!type\b)(?:[^"';]*?\s+from\s+)?["'](\.[^"']+)["']/gm;

function staticImports(file: string): string[] {
  const text = readFileSync(file, "utf8");
  const found: string[] = [];
  for (const match of text.matchAll(STATIC_IMPORT)) {
    const target = resolve(dirname(file), match[1]!.replace(/\.js$/, ".ts"));
    if (existsSync(target)) found.push(target);
  }
  return found;
}

/** Every module reachable from `entry`, with the importer that first reached it. */
function reach(entry: string): Map<string, string> {
  const start = resolve(SRC, entry);
  const via = new Map<string, string>([[start, ""]]);
  const queue = [start];
  while (queue.length > 0) {
    const file = queue.shift()!;
    for (const next of staticImports(file)) {
      if (via.has(next)) continue;
      via.set(next, file);
      queue.push(next);
    }
  }
  return via;
}

function chain(via: Map<string, string>, file: string): string {
  const path: string[] = [];
  for (let at = file; at; at = via.get(at) ?? "") path.unshift(at.slice(SRC.length + 1));
  return path.join(" -> ");
}

/**
 * The room lobby page is registered with the router like every other page, so `view/host-handover-model.ts` (pure words
 * and rules, no I/O) rides in with the lobby screen. Only the lobby screen's own files may import it.
 */
const ALLOWED_IMPORTERS: Record<string, readonly string[]> = {
  "view/host-handover-model.ts": [
    "scenes/room-lobby/lobby-screen.ts",
    "scenes/room-lobby/lobby-hosting-model.ts",
    "scenes/room-lobby/lobby-state.ts",
  ],
};

describe("host migration stays out of the offline boot path", () => {
  it("lists modules that exist", () => {
    for (const module of HOST_MIGRATION_MODULES) expect(existsSync(resolve(SRC, module)), module).toBe(true);
  });

  for (const entry of OFFLINE_ENTRIES) {
    it(`${entry} statically reaches none of them, bar the lobby screen's pure model`, () => {
      const via = reach(entry);
      const leaks: string[] = [];
      for (const module of HOST_MIGRATION_MODULES) {
        const target = resolve(SRC, module);
        if (!via.has(target)) continue;
        const allowed = (ALLOWED_IMPORTERS[module] ?? []).map((p) => resolve(SRC, p));
        const importers = [...via.keys()].filter((file) => staticImports(file).includes(target));
        if (importers.some((file) => !allowed.includes(file))) leaks.push(chain(via, target));
      }
      expect(leaks).toEqual([]);
    });
  }
});
