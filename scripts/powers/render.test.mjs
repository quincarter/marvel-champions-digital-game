import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, it } from "node:test";

describe("render.mjs", () => {
  // Node reads the file's TypeScript as it is: one import of another module of the client's, and no sheet can be made.
  it("can read the layout of the sheets from the client", async () => {
    const { CLIPS, frameTimes, sheetsOf } = await import("../../packages/client/src/view/power-clips.ts");
    for (const clip of Object.keys(CLIPS)) {
      assert.ok(frameTimes(clip).length > 0, clip);
      assert.ok(sheetsOf(clip).length > 0, clip);
    }
  });

  it("has rendered every power again since its timing or its marks changed", async () => {
    const { CLIPS } = await import("../../packages/client/src/view/power-clips.ts");
    const { layoutOf, RENDERED } = await import("./rendered.mjs");
    const rendered = JSON.parse(await readFile(RENDERED, "utf8"));
    const stale = Object.keys(CLIPS).filter((clip) => rendered[clip]?.layout !== layoutOf(clip));
    assert.deepEqual(stale, [], `node scripts/powers/render.mjs --put ${stale.join(",")}`);
  });
});
