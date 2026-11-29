// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { bar } from "../../test-support.js";
import "../mc-market-bar.js";

afterEach(() => document.body.replaceChildren());

describe("mc-market-bar", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-market-bar", { model: bar });
    const words = wordsOf(el);
    expect(words).toContain("GROOT'S CART");
    expect(words).toContain("1 CARD · 1U");
  });
});
