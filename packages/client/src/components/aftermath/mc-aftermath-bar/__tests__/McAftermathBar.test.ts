// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { bar } from "../../test-support.js";
import "../mc-aftermath-bar.js";

afterEach(() => document.body.replaceChildren());

describe("mc-aftermath-bar", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-aftermath-bar", { model: bar });
    const words = wordsOf(el);
    expect(words).toContain("One player at a time.");
    expect(words).toContain("CONFIRM PICKS");
  });
});
