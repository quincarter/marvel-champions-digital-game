// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import { findAll, mount, wordsOf } from "../../../../components/campaign/test-support.js";
import type { CoverEvent, CoverPageModel } from "../../../../components/cover/cover.types.js";
import "../mc-cover-page.js";

afterEach(() => document.body.replaceChildren());

const model = (phone: boolean): CoverPageModel => ({
  phone,
  art: null,
  glyph: "",
  chip: "MC10 · Campaign box",
  chipShort: "MC10",
  name: "The Rise of Red Skull",
  titleSize: 80,
  tagline: "A story in five issues",
  blurb: "Red Skull is back.",
  backLabel: "◂ Saga",
  backGlyph: null,
  actions: {
    progress: null,
    cta: { label: "Sign the roster", subtitle: null, enabled: true, glyph: null },
    second: null,
    expert: { label: "Expert campaign", subtitle: "Ready to sign", enabled: true, chevron: true },
  },
  error: null,
});

describe("mc-cover-page", () => {
  it("says the save would not open and offers one retry instead of the buttons", async () => {
    const el = await mount("mc-cover-page", {
      model: {
        ...model(false),
        actions: null,
        error: { message: "Could not open this save.", retryLabel: "Try again" },
      },
    });
    expect(wordsOf(el)).toContain("Could not open this save.");
    expect(
      findAll(el, "[data-stop]")
        .map((node) => node.getAttribute("data-stop"))
        .sort(),
    ).toEqual(["back", "retry"]);
    const seen: CoverEvent[] = [];
    el.addEventListener("mc-cover", (event) => seen.push((event as CustomEvent<CoverEvent>).detail));
    findAll(el, "[data-stop='retry']")[0]!.click();
    expect(seen).toEqual([{ type: "retry" }]);
  });

  it("says each part once: the chip, the title, the tag, the blurb and the buttons", async () => {
    const el = await mount("mc-cover-page", { model: model(false) });
    const words = wordsOf(el);
    expect(words.match(/THE RISE/g)).toHaveLength(1);
    expect(words.match(/A STORY IN FIVE ISSUES/gi)).toHaveLength(1);
    expect(words).toContain("MC10 · CAMPAIGN BOX");
    expect(words).toContain("Red Skull is back.");
    expect(
      findAll(el, "[data-stop]")
        .map((node) => node.getAttribute("data-stop"))
        .sort(),
    ).toEqual(["back", "cta", "expert"]);
  });

  it("stands a pack campaign's letter on the ink only where there is no picture", async () => {
    const bare = await mount("mc-cover-page", { model: { ...model(false), glyph: "F" } });
    expect(findAll(bare, ".glyph").map((node) => node.textContent)).toEqual(["F"]);
    const pictured = await mount("mc-cover-page", { model: { ...model(false), glyph: "F", art: { src: "x.webp" } } });
    expect(findAll(pictured, ".glyph")).toHaveLength(0);
  });

  it("reflects the phone arrangement, and raises Back as one typed event", async () => {
    const el = await mount("mc-cover-page", { model: model(true) });
    expect(el.hasAttribute("phone")).toBe(true);
    const seen: CoverEvent[] = [];
    el.addEventListener("mc-cover", (event) => seen.push((event as CustomEvent<CoverEvent>).detail));
    findAll(el, "[data-stop='back']")[0]!.click();
    expect(seen).toEqual([{ type: "back" }]);
  });
});
