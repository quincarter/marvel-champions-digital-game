// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { hero } from "../../test-support.js";
import "../mc-dossier-hero-side.js";

afterEach(() => document.body.replaceChildren());

describe("mc-dossier-hero-side", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-dossier-hero-side", { model: hero });
    const words = wordsOf(el);
    expect(words).toContain("BOW");
    expect(words).toContain("ISSUE #3");
    expect(words).toContain("Damage dealt");
    expect(words).toContain("12");
  });
});
