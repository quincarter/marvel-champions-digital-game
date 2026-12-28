import { describe, expect, it } from "vitest";
import { characterCardsOf, sideCard } from "./face-off-card.js";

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
});
