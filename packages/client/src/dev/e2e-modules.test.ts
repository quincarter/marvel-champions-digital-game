import { describe, expect, it } from "vitest";
import {
  e2eManifestOf,
  e2eModulePaths,
  requestedSource,
  reusedServerProblem,
  e2eManifestReader,
  testHookLeaksIn,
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

describe("testHookLeaksIn", () => {
  const chunk = (code: string, modules: Record<string, number> = {}) => ({
    fileName: "assets/index.js",
    code,
    modules: Object.fromEntries(Object.entries(modules).map(([id, renderedLength]) => [id, { renderedLength }])),
  });

  it("passes plain shipped code", () => {
    expect(testHookLeaksIn(chunk("const game = new Phaser.Game(config);", { "C:/app/src/main.ts": 40 }))).toEqual([]);
  });

  it("fails on any __mc hook, listed or not, including one invented here", () => {
    expect(testHookLeaksIn(chunk("globalThis.__mcGame=e;window.__mcFocusState=f"))).toEqual([
      "assets/index.js: __mcFocusState",
      "assets/index.js: __mcGame",
    ]);
    expect(testHookLeaksIn(chunk("window.__mcSomeHookNoListNames=()=>1"))).toEqual([
      "assets/index.js: __mcSomeHookNoListNames",
    ]);
    // The prefix alone, or a lower-case word after it, is not a hook name.
    expect(testHookLeaksIn(chunk("const __mc = 1, __mcount = 2;"))).toEqual([]);
  });

  it("lets the production bridges through, and only them", () => {
    expect(testHookLeaksIn(chunk("window.__mcKeyboard=k;globalThis.__mcBoot.stage=s"))).toEqual([]);
    expect(testHookLeaksIn(chunk("window.__mcKeyboardDebug=k"))).toEqual(["assets/index.js: __mcKeyboardDebug"]);
  });

  it("fails on the e2e build's own files", () => {
    expect(testHookLeaksIn(chunk('fetch("/e2e-modules.json")'))).toEqual(["assets/index.js: e2e-modules.json"]);
  });

  it("fails on code from a dev-only file: a dev fixture, src/dev/ or the ?screen= jumps", () => {
    const leaks = testHookLeaksIn(
      chunk("x", {
        "C:\\app\\src\\store\\dev-new-fixture.ts": 120,
        "C:/app/src/scenes/boot-dev-jump.ts": 30,
        "C:/app/src/dev/anything.ts": 5,
        "C:/app/src/campaign/dev-fixtures.ts": 0,
        // Product code imports a dev-hook.ts installer, which gates itself; its hook name is the code rule's.
        "C:/app/src/scenes/table-setup/dev-hook.ts": 25,
      }),
    );
    expect(leaks).toEqual([
      "assets/index.js: dev module C:/app/src/dev/anything.ts",
      "assets/index.js: dev module C:/app/src/scenes/boot-dev-jump.ts",
      "assets/index.js: dev module C:/app/src/store/dev-new-fixture.ts",
    ]);
  });
});

describe("e2eManifestReader", () => {
  it("keeps the manifest while the build id stands, and reloads it when a new build changes the id", () => {
    const files: Record<string, string> = {
      "e2e-build.json": JSON.stringify({ id: "b1" }),
      "e2e-modules.json": JSON.stringify({ "/a.ts": { file: "a1.js", exports: [] } }),
    };
    const reads: string[] = [];
    const manifest = e2eManifestReader((file) => {
      reads.push(file);
      return files[file]!;
    });
    expect(manifest()["/a.ts"]!.file).toBe("a1.js");
    expect(manifest()["/a.ts"]!.file).toBe("a1.js");
    expect(reads.filter((file) => file === "e2e-modules.json")).toHaveLength(1);
    files["e2e-build.json"] = JSON.stringify({ id: "b2" });
    files["e2e-modules.json"] = JSON.stringify({ "/a.ts": { file: "a2.js", exports: [] } });
    expect(manifest()["/a.ts"]!.file).toBe("a2.js");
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
