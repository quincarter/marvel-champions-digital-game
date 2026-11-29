// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import { picker } from "../../test-support.js";
import "../mc-aftermath-picker.js";

afterEach(() => document.body.replaceChildren());

describe("mc-aftermath-picker", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-aftermath-picker", { model: picker });
    const words = wordsOf(el);
    expect(words).toContain("GROOT: CHOOSING NOW");
    expect(words).toContain("All");
    expect(words).toContain("JUS");
    expect(words).toContain("Backflip");
    expect(words).toContain("Swinging Web Kick");
  });
});
