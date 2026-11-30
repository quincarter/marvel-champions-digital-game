// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, mount, wordsOf } from "../../test-support.js";
import type { RewindPhotoModel } from "../../rewind.types.js";
import "../mc-rewind-photo.js";

afterEach(() => document.body.replaceChildren());

const model: RewindPhotoModel = {
  picture: { src: "villain.jpg" },
  panel: null,
  taunt: "You were never going to win.",
  speaker: "The Collector",
  name: "The villain, in grey",
};

describe("mc-rewind-photo", () => {
  it("shows the villain in the torn frame with the taunt and its speaker, and names the photo", async () => {
    const el = await mount("mc-rewind-photo", { model });
    expect(find(el, ".window")!.getAttribute("aria-label")).toBe("The villain, in grey");
    expect(find(el, "mc-picture-tile")).not.toBeNull();
    const words = wordsOf(el);
    expect(words).toContain("You were never going to win.");
    expect(words).toContain("THE COLLECTOR");
  });

  it("shows the last panel when the scenario has no villain picture, and no taunt when there is none", async () => {
    const el = await mount("mc-rewind-photo", {
      model: { ...model, picture: null, taunt: "", panel: { src: "page5.jpg", x: 10, y: 20, w: 300, h: 200 } },
    });
    expect(find(el, "img.panel")).not.toBeNull();
    expect(find(el, ".taunt")).toBeNull();
  });
});
