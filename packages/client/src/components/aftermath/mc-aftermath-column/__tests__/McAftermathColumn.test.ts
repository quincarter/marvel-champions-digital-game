// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { column } from "../../test-support.js";
import "../mc-aftermath-column.js";

afterEach(() => document.body.replaceChildren());

describe("mc-aftermath-column", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-aftermath-column", { model: column });
    const words = wordsOf(el);
    expect(words).toContain("GROOT");
    expect(words).toContain("Choosing now");
    expect(words).toContain("SHIELD GEAR");
    expect(words).toContain("TAKEN GEAR");
    expect(words).toContain("WITH ROCKET");
    expect(words).toContain("Keep none");
  });
});
