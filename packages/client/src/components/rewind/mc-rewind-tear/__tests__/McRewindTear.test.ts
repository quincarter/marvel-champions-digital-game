// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { findAll, mount, wordsOf } from "../../test-support.js";
import "../mc-rewind-tear.js";

afterEach(() => document.body.replaceChildren());

describe("mc-rewind-tear", () => {
  it("draws the villain behind both halves of the page, and says nothing to a reader", async () => {
    const villain = { src: "villain.webp" };
    const page = { src: "page.webp" };
    const el = await mount("mc-rewind-tear", { model: { villain, page } });
    const drawn = findAll<HTMLElement & { picture: { src: string } }>(el, "mc-picture-tile").map((t) => t.picture.src);
    expect(drawn).toEqual(["villain.webp", "page.webp", "page.webp"]);
    expect(el.getAttribute("aria-hidden")).toBe("true");
    expect(wordsOf(el).trim()).toBe("");
  });

  it("still tears a blank page when the box has no picture of one", async () => {
    const el = await mount("mc-rewind-tear", { model: { villain: { src: "villain.webp" }, page: null } });
    expect(findAll(el, ".half")).toHaveLength(2);
  });
});
