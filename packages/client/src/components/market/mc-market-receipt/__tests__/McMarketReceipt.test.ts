// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { receipt } from "../../test-support.js";
import "../mc-market-receipt.js";

afterEach(() => document.body.replaceChildren());

describe("mc-market-receipt", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-market-receipt", { model: receipt });
    const words = wordsOf(el);
    expect(words).toContain("THIS VISIT");
    expect(words).toContain("Groot · Sneaky Plan");
    expect(words).toContain("−1U");
    expect(words).toContain("(in cart)");
    expect(words).toContain("5U · 0U");
  });
});
