import { describe, expect, it } from "vitest";
import { hoverKindShown } from "./hover-card.js";

describe("hoverKindShown", () => {
  const on = { hoverHeroCard: true, hoverVillainCard: true };
  it("follows the Hero and Villain card popover settings, and shows every other card", () => {
    expect(hoverKindShown({ type: "hero_identity" }, { ...on, hoverHeroCard: false })).toBe(false);
    expect(hoverKindShown({ type: "villain" }, { ...on, hoverVillainCard: false })).toBe(false);
    expect(hoverKindShown({ type: "hero_identity" }, on)).toBe(true);
    expect(hoverKindShown({ type: "ally" }, { hoverHeroCard: false, hoverVillainCard: false })).toBe(true);
    expect(hoverKindShown(undefined, { hoverHeroCard: false, hoverVillainCard: false })).toBe(true);
  });
});
