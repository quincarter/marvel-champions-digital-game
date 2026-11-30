// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { prompt } from "../../test-support.js";
import "../mc-market-prompt.js";

afterEach(() => document.body.replaceChildren());

describe("mc-market-prompt", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-market-prompt", { model: prompt });
    const words = wordsOf(el);
    expect(words).toContain("The Market · MC16 p. 5");
    expect(words).toContain("Spend units to add a card.");
  });
});
