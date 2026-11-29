// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { stall } from "../../test-support.js";
import "../mc-market-stall.js";

afterEach(() => document.body.replaceChildren());

describe("mc-market-stall", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-market-stall", { model: stall });
    const words = wordsOf(el);
    expect(words).toContain("1 UNIT");
    expect(words).toContain("2 CARDS");
    expect(words).toContain("2 UNITS");
    expect(words).toContain("END OF THE STALL · 3 CARDS");
    expect(words).toContain("NEED 2");
  });
});
