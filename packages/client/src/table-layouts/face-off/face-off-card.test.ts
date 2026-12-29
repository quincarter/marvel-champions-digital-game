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
    expect(faceCard({ characterCard: "tucked" }, 700).card).toMatchObject({ mode: "tucked", under: "foot" });
    expect(faceCard({ characterCard: "tucked" }, 500)).toEqual({});
    expect(faceCard({ characterCard: "hidden" }, 700)).toEqual({});
    // Shown cards have no room to stand there: no strip, and so no sliver of a card.
    expect(footPeek(undefined, 700)).toBe(0);
    expect(footPeek({ characterCard: "tucked" }, 700)).toBeGreaterThan(0);
    expect(faceCard(undefined, 700).card).toMatchObject({ mode: "shown", peek: 0 });
  });

  it("keeps the rows clear of a tucked card's edge, and takes nothing from them for one that shows none", () => {
    expect(edgeRoom({ characterCard: "tucked" }, 20)).toBeGreaterThan(0);
    expect(edgeRoom({ characterCard: "hidden" }, 20)).toBe(0);
    // The default, "shown", draws no edge wherever it has no room.
    expect(edgeRoom(undefined, 20)).toBe(0);
    expect(edgeRoom({ characterCard: "tucked" }, 200)).toBe(0);
  });
});
