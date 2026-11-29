// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, volume, wordsOf } from "../../test-support.js";
import "../mc-saga-row.js";

afterEach(() => document.body.replaceChildren());

describe("mc-saga-row", () => {
  it("says the volume number, the name, the box and the status", async () => {
    const el = await mount("mc-saga-row", { model: volume });
    const words = wordsOf(el);
    expect(words).toContain("VOL. 3");
    expect(words).toContain("GALAXY'S MOST WANTED");
    expect(words).toContain("MC12");
    expect(words).toContain("✓ COMPLETE");
  });

  it("is its volume's stop and raises the volume action on a press", async () => {
    const el = await mount("mc-saga-row", { model: volume });
    expect(el.getAttribute("data-stop")).toBe("vol-3");
    const seen: unknown[] = [];
    el.addEventListener("mc-pressed", (event) => seen.push((event as CustomEvent<{ action: unknown }>).detail.action));
    el.click();
    expect(seen).toEqual([{ type: "volume", number: 3 }]);
  });
});
