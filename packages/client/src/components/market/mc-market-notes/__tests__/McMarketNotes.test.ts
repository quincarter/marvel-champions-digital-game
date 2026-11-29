// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { notes } from "../../test-support.js";
import "../mc-market-notes.js";

afterEach(() => document.body.replaceChildren());

describe("mc-market-notes", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-market-notes", { model: notes });
    const words = wordsOf(el);
    expect(words).toContain("Units recorded");
    expect(words).toContain("Unspent units carry over");
  });
});
