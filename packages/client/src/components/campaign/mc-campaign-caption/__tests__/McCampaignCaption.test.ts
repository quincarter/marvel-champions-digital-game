// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import "../mc-campaign-caption.js";

afterEach(() => document.body.replaceChildren());

describe("mc-campaign-caption", () => {
  it("says its words in capitals", async () => {
    const el = await mount("mc-campaign-caption", { text: "A story in five issues" });
    expect(wordsOf(el)).toBe("A STORY IN FIVE ISSUES");
  });
});
