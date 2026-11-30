// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { hero } from "../../test-support.js";
import "../mc-dossier-hero.js";

afterEach(() => document.body.replaceChildren());

describe("mc-dossier-hero", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-dossier-hero", { model: hero });
    const words = wordsOf(el);
    expect(words).toContain("Bullseye.");
    expect(words).toContain("HAWKEYE");
    expect(words).toContain("#1");
    expect(words).toContain("WON");
    expect(words).toContain("NEXT");
    expect(words).toContain("SEALED");
  });
});
