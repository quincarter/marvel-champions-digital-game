// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { sheet } from "../../test-support.js";
import "../mc-market-sheet.js";

afterEach(() => document.body.replaceChildren());

describe("mc-market-sheet", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-market-sheet", { model: sheet });
    const words = wordsOf(el);
    expect(words).toContain("Groot · Sneaky Plan");
    expect(words).toContain("Close");
  });
});
