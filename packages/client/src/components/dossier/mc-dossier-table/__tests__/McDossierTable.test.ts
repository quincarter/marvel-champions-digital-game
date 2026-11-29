// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { table } from "../../test-support.js";
import "../mc-dossier-table.js";

afterEach(() => document.body.replaceChildren());

describe("mc-dossier-table", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-dossier-table", { model: table });
    const words = wordsOf(el);
    expect(words).toContain("MISSION PREP");
    expect(words).toContain("✓ EARNED");
    expect(words).toContain("✕ REMOVED");
    expect(words).toContain("Marauders defeated");
  });
});
