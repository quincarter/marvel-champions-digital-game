import { describe, expect, it } from "vitest";
import { characterCardsOf, edgeRoom, faceCard, footPeek, sideCard } from "./face-off-card.js";

describe("the character card choice", () => {
  it("is shown unless the player has picked another", () => {
    for (const stored of [undefined, {}, { characterCard: "sideways" }, { characterCard: 1 }])
      expect(characterCardsOf(stored)).toBe("shown");
    expect(characterCardsOf({ characterCard: "tucked" })).toBe("tucked");
  });

  it("gives a side no card at all when hidden", () => {
    expect(sideCard({ characterCard: "hidden" })).toEqual({});
    expect(sideCard({ characterCard: "tucked" }).card?.mode).toBe("tucked");
  });

  it("tucks a shown card under an upright table's faces, and drops it where the table is low or it is hidden", () => {
    expect(faceCard(footPeek(undefined, 700)).card).toMatchObject({ mode: "tucked", under: "foot" });
    expect(faceCard(footPeek(undefined, 500))).toEqual({});
    expect(faceCard(footPeek({ characterCard: "hidden" }, 700))).toEqual({});
  });

  it("keeps the rows clear of a card's edge, and takes nothing from them when hidden or when the lean is enough", () => {
    expect(edgeRoom({ characterCard: "tucked" }, 20)).toBeGreaterThan(0);
    expect(edgeRoom({ characterCard: "hidden" }, 20)).toBe(0);
    expect(edgeRoom({ characterCard: "tucked" }, 200)).toBe(0);
  });
});
