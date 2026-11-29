// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, volume, wordsOf } from "../../test-support.js";
import "../mc-saga-tile.js";

afterEach(() => document.body.replaceChildren());

describe("mc-saga-tile", () => {
  it("says the box, the volume, its name and its status in capitals", async () => {
    const el = await mount("mc-saga-tile", { model: volume });
    const words = wordsOf(el);
    expect(words).toContain("MC12");
    expect(words).toContain("VOL. 3");
    expect(words).toContain("GALAXY'S MOST WANTED");
    expect(words).toContain("✓ COMPLETE");
  });

  it("is its volume's focus stop and presses a volume action", async () => {
    const el = await mount("mc-saga-tile", { model: volume });
    expect(el.getAttribute("data-stop")).toBe("vol-3");
    const seen: unknown[] = [];
    el.addEventListener("mc-pressed", (event) => seen.push((event as CustomEvent<{ action: unknown }>).detail.action));
    el.click();
    expect(seen).toEqual([{ type: "volume", number: 3 }]);
  });

  it("marks the featured and the sealed volume, and flags an adjusted win in words", async () => {
    const el = await mount("mc-saga-tile", {
      model: { ...volume, selected: true, sealed: true, adjusted: "ADJUSTED" },
    });
    expect(el.hasAttribute("selected")).toBe(true);
    expect(el.hasAttribute("sealed")).toBe(true);
    expect(wordsOf(el)).toContain("ADJUSTED");
  });
});
