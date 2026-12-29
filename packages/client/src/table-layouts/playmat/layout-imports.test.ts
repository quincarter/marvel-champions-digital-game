/**
 * Placing cards must not wait for the card pool or the art (they take Vitest, and a slow device, tens of seconds), so
 * the layout's module reaches them only through a dynamic import. This walks its static imports.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const HERE = dirname(fileURLToPath(import.meta.url));
const SRC = resolve(HERE, "../..");
const HEAVY = /^(content|art|progression)\/|^session\.ts$/;

/** Every file `entry` pulls in when it is imported: type-only and dynamic imports don't, so they are not followed. */
function staticClosure(entry: string): string[] {
  const seen = new Set<string>();
  const queue = [entry];
  while (queue.length > 0) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    const code = readFileSync(file, "utf8");
    for (const [, specifier] of [
      ...code.matchAll(/^(?:import|export)\s+(?!type\s)[^;]*?\sfrom\s+["']([^"']+)["']/gms),
      ...code.matchAll(/^import\s+["']([^"']+)["']/gm),
    ]) {
      if (!specifier!.startsWith(".")) continue;
      const base = resolve(dirname(file), specifier!.replace(/\.js$/, ""));
      const next = [`${base}.ts`, join(base, "index.ts")].find((candidate) => existsSync(candidate));
      if (next) queue.push(next);
    }
  }
  return [...seen].map((file) => relative(SRC, file).replaceAll("\\", "/"));
}

describe("the layout's static imports", () => {
  test("reach neither the card pool, the art, progression nor the session", () => {
    expect(staticClosure(join(HERE, "playmat-layout.ts")).filter((file) => HEAVY.test(file))).toEqual([]);
  });

  test("would be seen if they did: the ground's do", () => {
    const ground = staticClosure(join(HERE, "ground.ts"));
    expect(ground).toContain("session.ts");
    expect(ground).toContain("content/pool.ts");
  });
});
