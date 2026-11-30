// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { header } from "../../test-support.js";
import "../mc-market-header.js";

afterEach(() => document.body.replaceChildren());

describe("mc-market-header", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-market-header", { model: header });
    const words = wordsOf(el);
    expect(words).toContain("GROOT");
    expect(words).toContain("ROCKET RACCOON");
    expect(words).toContain("ON THE SHELF");
    expect(words).toContain("2U");
    expect(words).toContain("3U");
  });
});
