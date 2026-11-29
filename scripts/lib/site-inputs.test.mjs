import { strict as assert } from "node:assert";
import { resolve } from "node:path";
import { test } from "node:test";
import { siteBuildAffectedBy, siteCodeInputs } from "./site-inputs.mjs";

const repo = resolve(import.meta.dirname, "../..");
const code = siteCodeInputs(repo);
const affected = (...paths) => siteBuildAffectedBy(paths, code);

test("the trace reaches both pages' scripts and the game code they import", () => {
  for (const path of [
    "packages/client/vite.site.config.ts",
    "packages/client/src/site/landing/landing.ts",
    "packages/client/src/site/moved/moved.ts",
    // The moved page reads the game's own saves.
    "packages/client/src/save-data/save-data.ts",
  ]) {
    assert.ok(code.includes(path), path);
  }
});

test("a type-only import is not followed: it leaves nothing in the build", () => {
  // pack-store.ts imports only types from @mc/content.
  assert.ok(code.includes("packages/client/src/packs/pack-store.ts"));
  assert.ok(!code.some((path) => path.startsWith("packages/content/")));
});

test("a change the pages are built from needs the build", () => {
  assert.ok(affected("packages/client/src/save-data/save-file.ts"));
  assert.ok(affected("packages/client/site/landing/landing.css"));
  assert.ok(affected("packages/client/public/releases/v1.0.0/index.html"));
  assert.ok(affected(".changes/v1.0.0.md"));
  assert.ok(affected("docs/screenshots/releases/1.0.0/release-notes-header.md"));
  assert.ok(affected("pnpm-lock.yaml"));
});

test("a change only the game reads does not", () => {
  assert.ok(!affected("packages/client/src/scenes/board.ts", "packages/engine/src/stack.ts", "README.md"));
  assert.ok(!affected("packages/client/vite.config.ts", ".github/workflows/release-on-merge.yml"));
  assert.ok(!affected());
});
