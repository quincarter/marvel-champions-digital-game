// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { chip } from "../../test-support.js";
import "../mc-market-chip.js";

afterEach(() => document.body.replaceChildren());

describe("mc-market-chip", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-market-chip", { model: chip });
    const words = wordsOf(el);
    expect(words).toContain("2U");
    expect(el.getAttribute("data-stop")).toBe("price:2");
    const seen: unknown[] = [];
    el.addEventListener("mc-pressed", (event) => seen.push((event as CustomEvent<{ action: unknown }>).detail.action));
    (el as unknown as { press(): void }).press();
    expect(seen).toEqual([{ type: "jump", price: 2 }]);
  });
});
