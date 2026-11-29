import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build, type Plugin } from "vite";
import { afterAll, describe, expect, it } from "vitest";
import { testHookLeaksIn, type HookGuardChunk } from "./e2e-modules.js";

/**
 * The shipped-build hook guard (`testHookLeaksIn`, run by `vite-e2e-modules.ts` on every `vite build` that is not the
 * e2e one) against real minified production bundles, so the chunk shape it reads (code, and each module's rendered
 * length) is the bundler's own. A hook no list names, and code from a dev-only file, must both fail it.
 */
const root = mkdtempSync(join(tmpdir(), "mc-hook-guard-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));

async function leaksOf(files: Record<string, string>): Promise<string[]> {
  const dir = mkdtempSync(join(root, "case-"));
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(join(dir, name, ".."), { recursive: true });
    writeFileSync(join(dir, name), text);
  }
  const leaks: string[] = [];
  const guard: Plugin = {
    name: "hook-guard-probe",
    generateBundle(_options, bundle) {
      for (const file of Object.values(bundle)) {
        if (file.type === "chunk") leaks.push(...testHookLeaksIn(file as unknown as HookGuardChunk));
      }
    },
  };
  await build({
    configFile: false,
    root: dir,
    logLevel: "silent",
    plugins: [guard],
    build: { write: false, minify: true, rollupOptions: { input: join(dir, "src/main.ts") } },
  });
  return leaks;
}

describe("the shipped-build hook guard, on a real production bundle", () => {
  it("passes a clean bundle and the production bridges", async () => {
    const leaks = await leaksOf({
      "src/main.ts": `(window as any).__mcKeyboard = (px: number) => document.body.style.setProperty("--kb", px + "px");
        console.log("ready");`,
    });
    expect(leaks).toEqual([]);
  });

  it("fails on a window hook no list names", async () => {
    const leaks = await leaksOf({ "src/main.ts": `(window as any).__mcInventedForThisTest = () => 42;` });
    expect(leaks).toEqual([expect.stringMatching(/: __mcInventedForThisTest$/)]);
  });

  it("fails on code from a dev fixture the shipped build pulled in", async () => {
    const leaks = await leaksOf({
      "src/store/dev-made-up-game.ts": `export const fixture = () => ({ cards: [1, 2, 3], name: "made up" });`,
      "src/main.ts": `import { fixture } from "./store/dev-made-up-game"; console.log(fixture());`,
    });
    expect(leaks).toEqual([expect.stringMatching(/: dev module .*\/src\/store\/dev-made-up-game\.ts$/)]);
  });
});
