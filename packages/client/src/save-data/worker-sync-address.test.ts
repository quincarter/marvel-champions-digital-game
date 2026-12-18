/**
 * A worker hears the page's run-time sync address (#1476) only through its name (`workerName`), so a worker whose code
 * reaches `syncServiceUrl` and is started without it would talk to `DEV_SYNC_URL` in the e2e build while its page talks
 * to the test's own server. This walks the import graph of every worker the client starts and checks each one that
 * reaches `transfer-config.ts` is named through `workerName`.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CONFIG = join(SRC, "save-data", "transfer-config.ts");

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts") ? [path] : [];
  });
}

/** The module a relative specifier names (`./x.js` is `./x.ts` on disk), or null for a package or asset. */
function resolveModule(from: string, specifier: string): string | null {
  if (!specifier.startsWith(".")) return null;
  const base = resolve(dirname(from), specifier.replace(/\.js$/, ""));
  for (const candidate of [`${base}.ts`, join(base, "index.ts")]) if (existsSync(candidate)) return candidate;
  return null;
}

/** Whether `entry`'s static and dynamic relative imports reach `target`. Type-only imports don't run, so they don't count. */
function reaches(entry: string, target: string): boolean {
  const seen = new Set<string>();
  const queue = [entry];
  while (queue.length > 0) {
    const file = queue.pop()!;
    if (file === target) return true;
    if (seen.has(file)) continue;
    seen.add(file);
    const code = readFileSync(file, "utf8");
    const imports = [
      ...code.matchAll(/^(?:import|export)\s+(?!type\s)[^;]*?\sfrom\s+["']([^"']+)["']/gms),
      ...code.matchAll(/^import\s+["']([^"']+)["']/gm),
      ...code.matchAll(/import\(\s*["']([^"']+)["']\s*\)/g),
    ];
    for (const match of imports) {
      const next = resolveModule(file, match[1]!);
      if (next) queue.push(next);
    }
  }
  return false;
}

/** Every `new Worker(new URL("…", import.meta.url), { … })` in the client: the worker's file and the options' text. */
const started = sources(SRC).flatMap((file) =>
  [
    ...readFileSync(file, "utf8").matchAll(
      /new Worker\(\s*new URL\(\s*["']([^"']+)["'],\s*import\.meta\.url\s*\),\s*(\{[^}]*\})/g,
    ),
  ].map((match) => ({
    from: relative(SRC, file),
    worker: resolve(dirname(file), match[1]!.replace(/\.js$/, ".ts")),
    options: match[2]!,
  })),
);

describe("workers that reach the sync address are told the page's (#1476)", () => {
  test("the client's workers are found", () => {
    expect(started.length).toBeGreaterThan(10);
  });

  test.each(started.filter(({ worker }) => reaches(worker, CONFIG)))(
    "$from names its worker through workerName",
    ({ options }) => {
      expect(options).toMatch(/name:\s*workerName\(/);
    },
  );
});
