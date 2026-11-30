// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { findAll, mount, wordsOf } from "../../test-support.js";
import type { FrozenBreakdownModel } from "../../frozen-deck.types.js";
import "../mc-frozen-breakdown.js";

afterEach(() => document.body.replaceChildren());

const model: FrozenBreakdownModel = {
  header: "40 CARDS · 38 + 2 CAMPAIGN",
  rows: [
    { key: "heroSet", count: 15, label: "Hero set", sublabel: "Always in.", badge: "LOCKED", locked: true },
    { key: "campaignCards", count: 2, label: "Market cards", sublabel: "Buy more.", badge: "OPEN", locked: false },
  ],
};

describe("mc-frozen-breakdown", () => {
  it("says the count, then each part with its words and its badge", async () => {
    const el = await mount("mc-frozen-breakdown", { model });
    const words = wordsOf(el);
    expect(words).toContain("40 CARDS · 38 + 2 CAMPAIGN");
    expect(words).toContain("Hero set");
    expect(words).toContain("Market cards");
    expect(findAll(el, ".badge").map((badge) => badge.textContent)).toEqual(["LOCKED", "OPEN"]);
    expect(findAll(el, ".badge[data-locked]")).toHaveLength(1);
  });

  it("draws nothing without a model", async () => {
    const el = await mount("mc-frozen-breakdown");
    expect(wordsOf(el)).toBe("");
  });
});
