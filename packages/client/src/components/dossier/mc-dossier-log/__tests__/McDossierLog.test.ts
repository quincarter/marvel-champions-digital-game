// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { log } from "../../test-support.js";
import "../mc-dossier-log.js";

afterEach(() => document.body.replaceChildren());

describe("mc-dossier-log", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-dossier-log", { model: log });
    const words = wordsOf(el);
    expect(words).toContain("ISSUE #1 · CROSSBONES");
    expect(words).toContain("3 delay counters");
    expect(words).toContain("p. 7");
    expect(words).toContain("Delay");
  });
});
