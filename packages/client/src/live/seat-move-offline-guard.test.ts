import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Single player and offline play never load the code that moves a seat between devices (#886): the static import graph of
 * the boot path (type-only imports and `import()` excluded, as the bundler splits on `import()`) must not reach it.
 */
const SRC = new URL("../", import.meta.url).pathname.replace(/^\/(?=[A-Za-z]:\/)/, "").replace(/\/$/, "");
const SEAT_MOVE_MODULES = ["live/seat-key.ts", "live/seat-mover.ts", "sync/seat-master.ts", "scenes/seat-move.ts"];
const OFFLINE_ENTRIES = ["main.ts", "scenes/title.ts", "scenes/board.ts", "scenes/pause.ts"];
const STATIC_IMPORT = /^\s*(?:import|export)\s+(?!type\b)(?:[^"';]*?\s+from\s+)?["'](\.[^"']+)["']/gm;

function reach(entry: string): Set<string> {
  const seen = new Set<string>([resolve(SRC, entry)]);
  for (const file of seen) {
    for (const match of readFileSync(file, "utf8").matchAll(STATIC_IMPORT)) {
      const target = resolve(dirname(file), match[1]!.replace(/\.js$/, ".ts"));
      if (existsSync(target)) seen.add(target);
    }
  }
  return seen;
}

describe("moving a seat stays out of the offline boot path", () => {
  it.each(OFFLINE_ENTRIES)("%s", (entry) => {
    const reached = reach(entry);
    expect(reached.size).toBeGreaterThan(50);
    expect(SEAT_MOVE_MODULES.filter((module) => reached.has(resolve(SRC, module)))).toEqual([]);
  });
});
