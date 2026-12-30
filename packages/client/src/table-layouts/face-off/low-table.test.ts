import { describe, expect, it } from "vitest";
import { basicPowersLayout, powersSayStats } from "../../view/basic-powers-layout.js";
import { closedPlayLie, sortPlace } from "../../view/card-group.js";
import { villainExtras } from "../../view/villain-extras.js";
import { chooseTableLayout } from "../index.js";
import { cardsOf, DOCK, LOW, sweepLowTables, tableAt } from "../low-table.test-support.js";

describe("Face-off on a low table", () => {
  sweepLowTables("face-off");

  it.each(LOW)("lays your cards in one row of tall tiles at %ix%i", async (width, height) => {
    await chooseTableLayout("face-off");
    for (const villainFoot of [0, DOCK]) {
      const { places } = cardsOf(tableAt(width, height, villainFoot ? { villainFoot } : {}), 2, 3, 2);
      expect(new Set(places.map(({ rect }) => rect.y)).size).toBe(1);
      for (const place of places) {
        const { mode, cards } = closedPlayLie(place, place.group === "upgrade" ? 3 : 2, place.group === "ally");
        expect(mode).toBe("tiles");
        for (const { rect } of cards) expect(rect.height).toBeGreaterThan(rect.width);
      }
      expect(sortPlace(places)).not.toBeNull();
    }
  });

  it("makes the allies the widest of them, with Sort over them, at Couch mode 200% on a 1080p screen", async () => {
    await chooseTableLayout("face-off");
    const { places } = cardsOf(tableAt(960, 540), 2, 3, 2);
    const [allies, upgrades, supports] = places.map(
      (place) => closedPlayLie(place, place.group === "upgrade" ? 3 : 2, place.group === "ally").cards[0]!.rect.width,
    );
    expect(allies).toBeGreaterThan(Math.max(upgrades!, supports!));
    expect(sortPlace(places)?.group).toBe("ally");
  });

  it("stands the villain's other cards as high as the minions, and folds none of four and two", async () => {
    await chooseTableLayout("face-off");
    const row = tableAt(960, 540).zones.enemies!;
    const { places, tiles } = villainExtras(row, 4, 2, 0, { apart: true, phone: false, low: true });
    expect(places.map(({ rect }) => rect.height)).toEqual([row.height, row.height]);
    expect(tiles.rows.scrolls).toBe(false);
    // Any other table keeps them over each other.
    const usual = villainExtras(row, 4, 2, 0, { apart: true, phone: false });
    expect(usual.places[0]!.rect.height).toBeLessThan(row.height);
  });

  it.each(LOW)("says the hero's stats once, all three with the powers, at %ix%i", async (width, height) => {
    await chooseTableLayout("face-off");
    const { basics, zones } = tableAt(width, height);
    expect(powersSayStats(basics)).toBe(true);
    const { cells, flip } = basicPowersLayout(basics!, ["thwart", "attack", "defend"], true);
    expect(cells.map(({ key }) => key)).toEqual(["thwart", "attack", "defend"]);
    expect(flip.x + flip.width).toBeLessThanOrEqual(zones.hand!.x);
    // Where the hero is a card that prints it, or the row is a phone's, Defend is left out.
    expect(basicPowersLayout(basics!, ["thwart", "attack", "defend"]).cells).toHaveLength(2);
    expect(powersSayStats({ x: 0, y: 0, width: 194, height: 52 })).toBe(false);
  });
});
