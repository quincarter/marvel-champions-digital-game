import assert from "node:assert/strict";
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
});
