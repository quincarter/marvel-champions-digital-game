// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { hidden } from "../../test-support.js";
import "../mc-dossier-hidden.js";

afterEach(() => document.body.replaceChildren());

describe("mc-dossier-hidden", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-dossier-hidden", { model: hidden });
    const words = wordsOf(el);
    expect(words).toContain("A.I.M.");
    expect(words).toContain("SEALED · 3 CARDS");
    expect(words).toContain("MC50 p. 5");
  });
});
