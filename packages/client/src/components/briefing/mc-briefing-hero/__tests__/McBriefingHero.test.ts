// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, mount, wordsOf } from "../../test-support.js";
import "../mc-briefing-hero.js";

afterEach(() => document.body.replaceChildren());

describe("mc-briefing-hero", () => {
  it("draws the picture under the issue number and title", async () => {
    const el = await mount("mc-briefing-hero", {
      model: { picture: { src: "panel.png" }, kicker: "Issue #2", title: "Deploy the Sentinels" },
    });
    expect(find(el, "mc-picture-tile")).not.toBeNull();
    expect(wordsOf(el)).toContain("Issue #2");
    expect(wordsOf(el)).toContain("Deploy the Sentinels");
    expect(el.hasAttribute("plain")).toBe(false);
  });

  it("is only its words with no picture", async () => {
    const el = await mount("mc-briefing-hero", { model: { picture: null, kicker: "Issue #1", title: "" } });
    expect(el.hasAttribute("plain")).toBe(true);
    expect(find(el, "mc-picture-tile")).toBeNull();
  });
});
