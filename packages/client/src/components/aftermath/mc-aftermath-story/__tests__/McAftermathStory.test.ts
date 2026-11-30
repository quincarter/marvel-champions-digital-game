// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { story } from "../../test-support.js";
import "../mc-aftermath-story.js";

afterEach(() => document.body.replaceChildren());

describe("mc-aftermath-story", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-aftermath-story", { model: story });
    const words = wordsOf(el);
    expect(words).toContain("Panel art: Crossbones");
    expect(words).toContain("Nick Fury");
    expect(words).toContain("Good work, team.");
  });
});
