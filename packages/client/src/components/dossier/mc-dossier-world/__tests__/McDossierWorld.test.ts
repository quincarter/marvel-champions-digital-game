// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { world } from "../../test-support.js";
import "../mc-dossier-world.js";

afterEach(() => document.body.replaceChildren());

describe("mc-dossier-world", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-dossier-world", { model: world });
    const words = wordsOf(el);
    expect(words).toContain("Delay counters");
    expect(words).toContain("Placed on the main scheme at setup.");
  });
});
