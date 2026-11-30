// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { cell } from "../../test-support.js";
import "../mc-aftermath-picker-cell.js";

afterEach(() => document.body.replaceChildren());

describe("mc-aftermath-picker-cell", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-aftermath-picker-cell", { model: cell });
    const words = wordsOf(el);
    expect(words).toContain("Backflip");
  });
});
