// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { pool } from "../../test-support.js";
import "../mc-dossier-pool.js";

afterEach(() => document.body.replaceChildren());

describe("mc-dossier-pool", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-dossier-pool", { model: pool });
    const words = wordsOf(el);
    expect(words).toContain("COSMO");
    expect(words).toContain("ON YOUR SIDE");
    expect(words).toContain("AGAINST YOU");
  });
});
