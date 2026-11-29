import { describe, expect, it } from "vitest";
import { e2eModulePaths, requestedSource, testHookMarkersIn } from "./e2e-modules.js";

const CLIENT = new URL("../../", import.meta.url).pathname.replace(/^\/(?=[A-Za-z]:\/)/, "").replace(/\/$/, "");

describe("e2eModulePaths", () => {
  it("reads /src/ strings in every quoting, resolve() paths and the dev store files", () => {
    const files = [
      { path: `${CLIENT}/e2e/a.spec.ts`, text: `await import("/src/session.ts"); import('/src/tokens.ts')` },
      {
        path: `${CLIENT}/e2e/nested/b.ts`,
        text: "import(`/src/view/board-model.ts`); resolve( import.meta.dirname , '../../../engine/src/index.ts' )",
      },
    ];
    const { found, missing } = e2eModulePaths(CLIENT, files, [`${CLIENT}/src/store/dev-angel-game.ts`], () => true);
    expect(missing).toEqual([]);
    expect(found).toEqual(
      [
        `${CLIENT}/src/session.ts`,
        `${CLIENT}/src/tokens.ts`,
        `${CLIENT}/src/view/board-model.ts`,
        `${CLIENT.replace(/\/client$/, "")}/engine/src/index.ts`,
        `${CLIENT}/src/store/dev-angel-game.ts`,
      ].sort(),
    );
  });

  it("lists a named module that is not on disk, with the file that names it", () => {
    const files = [{ path: `${CLIENT}/e2e/a.spec.ts`, text: `import("/src/gone.ts")` }];
    const { found, missing } = e2eModulePaths(CLIENT, files, [], () => false);
    expect(found).toEqual([]);
    expect(missing).toEqual([`e2e/a.spec.ts: ${CLIENT}/src/gone.ts`]);
  });

  it("finds every module the real specs name on disk", async () => {
    const { readdirSync, readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const walk = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith(".ts") ? [join(dir, e.name)] : [],
      );
    const files = walk(join(CLIENT, "e2e")).map((path) => ({ path, text: readFileSync(path, "utf8") }));
    const { found, missing } = e2eModulePaths(CLIENT, files, []);
    expect(missing).toEqual([]);
    expect(found).toContain(`${CLIENT}/src/session.ts`);
  });
});

describe("requestedSource", () => {
  it("maps /src/ and /@fs/ requests to files, and leaves everything else", () => {
    expect(requestedSource(CLIENT, "/src/session.ts?t=1")).toBe(`${CLIENT}/src/session.ts`);
    expect(requestedSource(CLIENT, "/@fs/C:/repo/packages/engine/src/index.ts")).toBe(
      "C:/repo/packages/engine/src/index.ts",
    );
    expect(requestedSource(CLIENT, "/assets/main.js")).toBeNull();
  });
});

describe("testHookMarkersIn", () => {
  it("names each test hook a chunk carries, and none in plain code", () => {
    expect(testHookMarkersIn("globalThis.__mcGame=e;window.__mcResetForTest=r")).toEqual([
      "__mcResetForTest",
      "__mcGame",
    ]);
    expect(testHookMarkersIn("const game = new Phaser.Game(config);")).toEqual([]);
  });
});
