// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { mount, wordsOf } from "../../test-support.js";
import "../mc-campaign-mark.js";

afterEach(() => document.body.replaceChildren());

describe("mc-campaign-mark", () => {
  it("says its word, so the tone is never the only sign", async () => {
    const el = await mount("mc-campaign-mark", { label: "Against you", tone: "harm" });
    expect(wordsOf(el)).toBe("Against you");
    expect(el.getAttribute("tone")).toBe("harm");
  });
});
