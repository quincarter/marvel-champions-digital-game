// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, mount } from "../../test-support.js";
import type { RunPageCrop } from "../../../../view/campaign-run-model.js";
import "../mc-page-crop.js";

afterEach(() => document.body.replaceChildren());

const crop: RunPageCrop = {
  file: "05-finale",
  width: 1000,
  height: 500,
  rect: { x: 0, y: 0, w: 1000, h: 500 },
  beats: [{ x: 0, y: 0, w: 1000, h: 500 }],
};

describe("mc-page-crop", () => {
  it("draws nothing until its box is measured", async () => {
    const el = await mount("mc-page-crop", { src: "page.jpg", crop });
    expect(find(el, "img")).toBeNull();
  });

  it("cover-fits the crop into its box: scaled to fill, never narrower than the box", async () => {
    const el = await mount("mc-page-crop", { src: "page.jpg", crop });
    (el as unknown as { box: { width: number; height: number } }).box = { width: 400, height: 400 };
    await (el as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    const img = find<HTMLImageElement>(el, "img")!;
    // 1000x500 into 400x400 scales by 0.8 (height-bound): a 800px wide picture, cropped at the sides.
    expect(img.style.width).toBe("800px");
    expect(img.getAttribute("aria-hidden")).toBe("true");
  });
});
