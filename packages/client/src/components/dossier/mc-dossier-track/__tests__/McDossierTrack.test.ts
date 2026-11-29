// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { ladder } from "../../test-support.js";
import "../mc-dossier-track.js";

afterEach(() => document.body.replaceChildren());

describe("mc-dossier-track", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-dossier-track", { model: ladder });
    const words = wordsOf(el);
    expect(words).toContain("BOUNTY");
    expect(words).toContain("Rung one");
    expect(words).toContain("ACTIVE");
    expect(words).toContain("NOT YET");
  });
});
