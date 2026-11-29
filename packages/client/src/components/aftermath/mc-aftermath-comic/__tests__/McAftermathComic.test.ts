// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { comic } from "../../test-support.js";
import "../mc-aftermath-comic.js";

afterEach(() => document.body.replaceChildren());

describe("mc-aftermath-comic", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-aftermath-comic", { model: comic });
    const words = wordsOf(el);
    expect(words).toContain("After issue #1");
    expect(words).toContain("CROSSBONES");
    expect(words).toContain("Later that night.");
    expect(words).toContain("LOGGED · 3 DELAY COUNTERS");
    expect(words).toContain("NEXT ▸");
  });
});
