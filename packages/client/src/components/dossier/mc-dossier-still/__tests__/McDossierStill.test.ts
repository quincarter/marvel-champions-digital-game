// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { still } from "../../test-support.js";
import "../mc-dossier-still.js";

afterEach(() => document.body.replaceChildren());

describe("mc-dossier-still", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-dossier-still", { model: still });
    const words = wordsOf(el);
    expect(words).toContain("Gamora");
    expect(words).toContain("p. 12");
  });
});
