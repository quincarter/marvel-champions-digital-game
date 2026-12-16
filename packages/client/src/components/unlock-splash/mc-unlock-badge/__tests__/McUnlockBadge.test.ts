// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../../campaign/test-support.js";
import type { McUnlockBadge } from "../McUnlockBadge.js";
import "../mc-unlock-badge.js";

afterEach(() => document.body.replaceChildren());

describe("mc-unlock-badge", () => {
  it("prints its words on the plate and stays unshown until the reveal reaches it", async () => {
    const el = await mount<McUnlockBadge>("mc-unlock-badge", { text: "+500 champion points", kind: "points" });
    expect(wordsOf(el)).toBe("+500 champion points");
    expect(el.getAttribute("kind")).toBe("points");
    expect(el.hasAttribute("shown")).toBe(false);
    el.shown = true;
    await el.updateComplete;
    expect(el.hasAttribute("shown")).toBe(true);
  });
});
