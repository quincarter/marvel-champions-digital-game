import { describe, expect, it } from "vitest";
import {
  e2eManifestOf,
  e2eModulePaths,
  requestedSource,
  reusedServerProblem,
  testHookMarkersIn,
  type E2eBundleFile,
} from "./e2e-modules.js";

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
    expect(testHookMarkersIn("globalThis.__mcGame=e;window.__mcFocusState=f")).toEqual(["__mcGame", "__mcFocusState"]);
    expect(testHookMarkersIn("const game = new Phaser.Game(config);")).toEqual([]);
  });
});

describe("e2eManifestOf", () => {
  const html = {
    type: "chunk",
    fileName: "assets/main.js",
    isEntry: true,
    facadeModuleId: "C:\\app\\index.html",
  } as const;
  const session: E2eBundleFile = {
    type: "chunk",
    fileName: "assets/e2e-0.js",
    isEntry: true,
    facadeModuleId: "C:/app/src/session.ts",
  };
  const tokens: E2eBundleFile = {
    type: "chunk",
    fileName: "assets/e2e-1.js",
    isEntry: true,
    facadeModuleId: "C:/app/src/tokens.ts",
  };
  const wanted = ["C:/app/src/session.ts", "C:/app/src/tokens.ts"];

  it("maps every requested module in the client bundle, the one with the primary HTML entry", () => {
    const manifest = e2eManifestOf([html, { ...session, exports: ["appSession"] }, tokens], wanted);
    expect(manifest).toEqual({
      "C:/app/src/session.ts": { file: "assets/e2e-0.js", exports: ["appSession"] },
      "C:/app/src/tokens.ts": { file: "assets/e2e-1.js", exports: [] },
    });
  });

  it("skips a worker's sub-build, which has no HTML entry", () => {
    const worker: E2eBundleFile = {
      type: "chunk",
      fileName: "assets/engine.worker.js",
      isEntry: true,
      facadeModuleId: "C:/app/w.ts",
    };
    expect(e2eManifestOf([worker], wanted)).toBeNull();
  });

  it("fails when the client bundle is missing one requested module, or all of them", () => {
    expect(() => e2eManifestOf([html, session], wanted)).toThrow(/no entry chunk for:\n {2}C:\/app\/src\/tokens\.ts/);
    expect(() => e2eManifestOf([html], wanted)).toThrow(/session\.ts[\s\S]*tokens\.ts/);
  });
});

describe("reusedServerProblem", () => {
  const build = JSON.stringify({ id: "b1" });

  it("accepts a server that serves the e2e build on disk", () => {
    expect(reusedServerProblem(build, build)).toBeNull();
  });

  it("refuses a dev server or another app, which has no build id", () => {
    expect(reusedServerProblem(null, build)).toMatch(/not an e2e build/);
    expect(reusedServerProblem("<!doctype html>", build)).toMatch(/not an e2e build/);
  });

  it("refuses a preview of another build, and a run with no build on disk", () => {
    expect(reusedServerProblem(JSON.stringify({ id: "b0" }), build)).toMatch(/another e2e build/);
    expect(reusedServerProblem(build, null)).toMatch(/no e2e build on disk/);
  });
});

