// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { wallet } from "../../test-support.js";
import "../mc-market-wallet.js";

afterEach(() => document.body.replaceChildren());

describe("mc-market-wallet", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-market-wallet", { model: wallet });
    const words = wordsOf(el);
    expect(words).toContain("GROOT");
    expect(words).toContain("6 → 4U");
    expect(el.hasAttribute("active")).toBe(true);
  });
});
