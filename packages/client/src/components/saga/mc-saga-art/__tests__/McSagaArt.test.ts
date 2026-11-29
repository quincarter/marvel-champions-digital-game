// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, mount, wordsOf } from "../../test-support.js";
import type { SagaArtModel } from "../../saga.types.js";
import "../mc-saga-art.js";

afterEach(() => document.body.replaceChildren());

const base: SagaArtModel = { picture: null, glyph: "3", tag: "VOL. 3", complete: null, adjusted: null };

describe("mc-saga-art", () => {
  it("draws the glyph and the tab when the box has no picture", async () => {
    const el = await mount("mc-saga-art", { model: base });
    expect(find(el, ".glyph")?.textContent).toBe("3");
    expect(find(el, ".tag")?.textContent).toBe("VOL. 3");
    expect(find(el, ".stamps")).toBeNull();
  });

  it("draws the picture instead of the glyph when there is one", async () => {
    const el = await mount("mc-saga-art", { model: { ...base, picture: { src: "x.png" } } });
    expect(find(el, "mc-picture-tile")).not.toBeNull();
    expect(find(el, ".glyph")).toBeNull();
  });

  it("stamps a finished volume COMPLETE, and ADJUSTED under it when only adjusted runs won it", async () => {
    const el = await mount("mc-saga-art", { model: { ...base, complete: "COMPLETE", adjusted: "ADJUSTED" } });
    expect(wordsOf(el)).toContain("COMPLETE");
    expect(find(el, ".stamp.adjusted")?.textContent).toBe("ADJUSTED");
  });
});
