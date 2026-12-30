import { strict as assert } from "node:assert";
import { resolve } from "node:path";
import { test } from "node:test";
import { memoryTree, siteBuildNeeded, siteCodeInputs, workingTree } from "./site-inputs.mjs";

const repo = resolve(import.meta.dirname, "../..");
const real = workingTree(repo);
const realNeeds = (...changed) => siteBuildNeeded(changed, real, real).build;

test("the trace reaches both pages' scripts and the game code they import, and follows every import", () => {
  const { files, unresolved } = siteCodeInputs(real);
  for (const path of [
    "packages/client/vite.site.config.ts",
    "packages/client/src/site/landing/landing.ts",
    "packages/client/src/site/moved/moved.ts",
    // The moved page reads the game's own saves.
    "packages/client/src/save-data/save-data.ts",
  ]) {
    assert.ok(files.includes(path), path);
  }
  assert.deepEqual(unresolved, []);
});

test("a type-only import is not followed: it leaves nothing in the build", () => {
  const { files } = siteCodeInputs(real);
  // pack-store.ts imports only types from @mc/content.
  assert.ok(files.includes("packages/client/src/packs/pack-store.ts"));
  assert.ok(!files.some((path) => path.startsWith("packages/content/src/")));
});

test("a change the pages are built from needs the build", () => {
  assert.ok(realNeeds("packages/client/src/save-data/save-file.ts"));
  assert.ok(realNeeds("packages/client/site/landing/landing.css"));
  assert.ok(realNeeds("packages/client/public/releases/v1.0.0/index.html"));
  assert.ok(realNeeds(".changes/v1.0.0.md"));
  assert.ok(realNeeds("docs/screenshots/releases/1.0.0/release-notes-header.md"));
  assert.ok(realNeeds("pnpm-lock.yaml", "pnpm-workspace.yaml"));
  // Found by `import.meta.glob`, which the trace does not follow.
  assert.ok(realNeeds("packages/client/src/table-layouts/a-table/landing/landing.json"));
});

test("a change to the detector itself needs the build", () => {
  assert.ok(realNeeds("scripts/site-build-needed.mjs"));
  assert.ok(realNeeds("scripts/lib/site-inputs.mjs"));
});

test("a change to any workspace package's manifest needs the build, exports and all", () => {
  // Only the exports map of a package the site imports changes, with no source file beside it.
  assert.ok(realNeeds("packages/sync-worker/package.json"));
  assert.ok(realNeeds("packages/content/package.json"));
});

test("a change only the game reads does not", () => {
  assert.ok(!realNeeds("packages/client/src/scenes/board.ts", "packages/engine/src/stack.ts", "README.md"));
  assert.ok(!realNeeds("packages/client/vite.config.ts", ".github/workflows/release-on-merge.yml"));
  assert.ok(!realNeeds("packages/client/src/table-layouts/a-table/a-table-layout.ts"));
  assert.ok(!realNeeds());
  // An unreleased changelog fragment, which nearly every pull request adds: the history reads released notes only.
  assert.ok(!realNeeds(".changes/unreleased/Changed-20261129-073354.yaml"));
});

// A small tree: the config imports a helper that imports a leaf; the leaf is what a pull request deletes.
const base = {
  "packages/client/vite.site.config.ts": `import { helper } from "./src/site/helper.js";`,
  "packages/client/vite-release-history.ts": `export const x = 1;`,
  "packages/client/site/landing/index.html": `<script type="module" src="../../src/site/landing/landing.ts"></script>`,
  "packages/client/src/site/landing/landing.ts": `import { leaf } from "../../save-data/leaf.js";`,
  "packages/client/src/site/helper.ts": `export const helper = 1;`,
  "packages/client/src/save-data/leaf.ts": `export const leaf = 1;`,
  "packages/client/src/scenes/board.ts": `export const board = 1;`,
};

test("deleting a file the build imports, with its importer unchanged, needs the build", () => {
  const head = { ...base };
  delete head["packages/client/src/save-data/leaf.ts"];
  const result = siteBuildNeeded(["packages/client/src/save-data/leaf.ts"], memoryTree(head), memoryTree(base));
  assert.equal(result.build, true);
  assert.match(result.reason, /can't follow .*leaf\.js/);
});

test("renaming an input away needs the build through its old name, even once nothing imports it", () => {
  const head = { ...base, "packages/client/src/site/landing/landing.ts": `export const leaf = 2;` };
  delete head["packages/client/src/save-data/leaf.ts"];
  head["packages/client/src/save-data/moved-leaf.ts"] = `export const leaf = 1;`;
  const changed = ["packages/client/src/save-data/moved-leaf.ts", "packages/client/src/save-data/leaf.ts"];
  // The old path is an input of the base tree only.
  assert.equal(siteBuildNeeded(changed, memoryTree(head), memoryTree(base)).build, true);
});

test("an @mc import that names nothing, or a base tree that can't be read, needs the build", () => {
  const head = {
    ...base,
    "packages/client/src/site/helper.ts": `import { a } from "@mc/missing"; export const h = a;`,
  };
  assert.equal(siteBuildNeeded([], memoryTree(head), memoryTree(base)).build, true);
  assert.equal(siteBuildNeeded(["packages/client/src/scenes/board.ts"], memoryTree(base), null).build, true);
});

test("a deleted file the build never read does not need it", () => {
  const head = { ...base };
  delete head["packages/client/src/scenes/board.ts"];
  const result = siteBuildNeeded(["packages/client/src/scenes/board.ts"], memoryTree(head), memoryTree(base));
  assert.equal(result.build, false);
});
