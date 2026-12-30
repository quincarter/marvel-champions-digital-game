import { describe, expect, it } from "vitest";
import { faceCardIn } from "../../view/low-table.js";
import { smallPileSlots } from "../../view/small-piles.js";
import { chooseTableLayout } from "../index.js";
import { LOW, sweepLowTables, tableAt } from "../low-table.test-support.js";

describe("Playmat on a low table", () => {
  sweepLowTables("playmat");

  it.each(LOW)("draws the hero and the villain whole, and its piles side by side, at %ix%i", async (width, height) => {
    await chooseTableLayout("playmat");
    const { me, villain, encounter, myPiles } = tableAt(width, height).zones;
    for (const place of [me!, villain!]) expect(faceCardIn({ width, height }, place)!.width).toBeGreaterThan(110);
    for (const place of [encounter!, myPiles!]) {
      const [deck, used] = smallPileSlots(place, 2);
      expect(deck!.y).toBe(used!.y);
      expect(deck!.height).toBe(place.height);
    }
  });
});
