import { describe, expect, it } from "vitest";
import { closedPlayLie, sortPlace } from "../../view/card-group.js";
import { logDockWidthFor } from "../../view/log-dock.js";
import { faceCardIn } from "../../view/low-table.js";
import { smallPileSlots } from "../../view/small-piles.js";
import { villainExtras } from "../../view/villain-extras.js";
import { chooseTableLayout } from "../index.js";
import { cardsOf, DOCK, LOW, sweepLowTables, tableAt } from "../low-table.test-support.js";

describe("Playmat on a low table", () => {
  sweepLowTables("playmat");

  it.each(LOW)("draws the hero and the villain whole, and its piles side by side, at %ix%i", async (width, height) => {
    await chooseTableLayout("playmat");
    const table = tableAt(width, height);
    const { me, villain, encounter, myPiles } = table.zones;
    for (const place of [me!, villain!]) expect(faceCardIn(table, place)!.width).toBeGreaterThan(110);
    for (const place of [encounter!, myPiles!]) {
      const [deck, used] = smallPileSlots(place, 2);
      expect(deck!.y).toBe(used!.y);
      expect(deck!.height).toBe(place.height);
    }
  });

  it("narrows the villain's piles before a minion goes out of sight", async () => {
    await chooseTableLayout("playmat");
    let narrowed = 0;
    for (const [width, height] of LOW)
      for (const villainFoot of [0, DOCK, 200])
        for (const minions of [0, 2, 3, 4, 5, 6])
          for (const attached of [0, 1, 3]) {
            const villainRow = { minions, attached, environments: 0, mains: 1, sides: 0 };
            const { encounter, enemies } = tableAt(width, height, { villainFoot, villainRow }).zones;
            if (encounter!.width < tableAt(width, height, { villainFoot }).zones.encounter!.width) {
              narrowed++;
              continue;
            }
            const table = { apart: false, phone: false, lowTable: true };
            const { rows } = villainExtras(enemies!, minions, attached, 0, table).tiles;
            expect(rows.scrolls, `${width}x${height}, foot ${villainFoot}, ${minions} and ${attached}`).toBe(false);
          }
    expect(narrowed).toBeGreaterThan(0);
  });

  it.each([
    [960, 540, 1],
    [1024, 560, 2],
    [800, 500, 1],
  ])("keeps Sort and the allies' tiles with the log open at %ix%i, %i heroes", async (width, height, playerCount) => {
    await chooseTableLayout("playmat");
    const table = tableAt(width, height, { playerCount, villainDock: logDockWidthFor(width, true) });
    const { places } = cardsOf(table, 2, 3, 2);
    expect(sortPlace(places)).not.toBeNull();
    expect(
      closedPlayLie(
        places.find(({ group }) => group === "ally")!,
        2,
        true,
      ).mode,
    ).toBe("tiles");
  });
});
