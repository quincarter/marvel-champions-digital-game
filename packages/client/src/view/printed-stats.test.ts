import { describe, expect, it } from "vitest";
import type { BurstStat, PrintedBurst } from "./printed-burst.js";
import type { CharacterPanel, StatTile } from "./board-model.js";
import {
  damageIcons,
  damageToSay,
  printedKindOf,
  printedObstacles,
  printedStatSpots,
  saysItAll,
  statCardKindOf,
} from "./printed-stats.js";

const CARD = { x: 100, y: 50, width: 200, height: 280 };
const OPEN = { top: 50, bottom: 330 };
const at = (top: number, width = 0.2291): PrintedBurst => ({ x: 0.104, top, width, bright: false });
const ALLY: Partial<Record<BurstStat, PrintedBurst>> = { THW: at(0.18), ATK: at(0.385) };

describe("whose printed column a card's stats are", () => {
  it("follows the printed card, not what it is treated as", () => {
    expect(statCardKindOf(["THW", "ATK"], "ally")).toBe("ally");
    expect(statCardKindOf(["ATK", "SCH"], "minion")).toBe("enemy");
    // An ally that is a minion now has a SCH its card does not print.
    expect(statCardKindOf(["ATK", "SCH"], "ally")).toBeNull();
    // A hero that is a minion now (Reluctant Foe) prints a THW and a DEF, and no SCH.
    expect(statCardKindOf(["ATK", "SCH"], "hero_identity")).toBeNull();
    expect(statCardKindOf(["ATK", "SCH"], undefined)).toBeNull();
    expect(statCardKindOf([], "minion")).toBeNull();
  });
});

describe("where a changed stat goes on its card", () => {
  it("puts the picture on the printed burst", () => {
    const [thwart] = printedStatSpots(CARD, "ally", ["THW", "ATK"], ALLY, OPEN)!;
    expect(thwart!.burst.x + thwart!.burst.width / 2).toBeCloseTo(100 + 0.104 * 200);
    expect(thwart!.burst.y).toBeCloseTo(50 + 0.18 * 280);
    expect(thwart!.damageCovered).toBe(false);
  });

  it("moves an ally's damage off its covered icons, under the change or beside it, never over it", () => {
    const small = { x: 0, y: 0, width: 95, height: 133 };
    const attack = (bottom: number) => printedStatSpots(small, "ally", ["ATK"], ALLY, { top: 0, bottom })![0]!;
    const burstFoot = attack(133).burst.y + attack(133).burst.height;
    for (const bottom of [burstFoot, burstFoot + 3, burstFoot + 8]) {
      const { chip, damage, damageCovered } = attack(bottom);
      expect(damageCovered).toBe(true);
      expect(damage.y + damage.height).toBeLessThanOrEqual(bottom);
      expect(damage.y >= chip.y + 7 || damage.x >= chip.x + chip.width).toBe(true);
    }
  });

  it("leaves the whole card to its badges when one stat cannot be read on it", () => {
    const spots = (found: typeof ALLY, room = OPEN, card = CARD) =>
      printedStatSpots(card, "ally", ["THW", "ATK"], found, room);
    expect(spots({ THW: at(0.18) })).toBeNull();
    // Under something at the top, and under the strips at the foot.
    expect(spots(ALLY, { ...OPEN, top: 110 })).toBeNull();
    expect(spots(ALLY, { ...OPEN, bottom: 180 })).toBeNull();
  });

  it("keeps a small card's stats in their printed places while the card's numbers hold", () => {
    const small = { x: 0, y: 0, width: 60, height: 84 };
    const held = {
      cardType: "ally",
      stats: [{ label: "THW", value: "1", printed: "1", bonus: 0 }],
    } as unknown as CharacterPanel;
    const spots = printedStatSpots(small, "ally", ["THW", "ATK"], ALLY, { top: 0, bottom: 84 })!;
    expect(spots).toHaveLength(2);
    // Nothing is drawn, so what pictures and tags keep clear of is the burst's own width.
    printedObstacles(spots, held).forEach((taken, i) => expect(taken.width).toBe(spots[i]!.burst.width));
  });

  it("gives a changed number a badge where its burst is too small to read it in", () => {
    const at = (width: number) =>
      printedStatSpots({ x: 0, y: 0, width, height: width * 1.4 }, "ally", ["THW", "ATK"], ALLY, {
        top: 0,
        bottom: width * 1.4,
        redrawn: true,
      });
    expect(at(60)).toBeNull();
    expect(at(90)).toHaveLength(2);
  });

  it("says an ally's damage beside the burst when its icons are covered", () => {
    const room = { top: 50, bottom: 196 };
    const [thwart, attack] = printedStatSpots(CARD, "ally", ["THW", "ATK"], ALLY, room)!;
    expect(thwart!.damageCovered).toBe(false);
    expect(attack!.damageCovered).toBe(true);
    expect(attack!.damage.y + attack!.damage.height).toBeLessThanOrEqual(room.bottom);
    expect(attack!.damage.x).toBeGreaterThan(attack!.burst.x + attack!.burst.width * 0.9);
  });
});

describe("the icons of an ally's changed damage", () => {
  const spot = printedStatSpots(CARD, "ally", ["ATK"], ALLY, OPEN)![0]!;

  it("covers all that is printed under it, more or fewer", () => {
    const wide = damageIcons(spot, 3, 1)!;
    const narrow = damageIcons(spot, 1, 3)!;
    expect([wide.frame, narrow.frame]).toEqual(["consequential/3", "consequential/1"]);
    expect(narrow.at.width).toBeLessThan(wide.at.width / 2);
    expect(narrow.cover).toEqual(wide.cover);
    expect(wide.cover.width).toBeCloseTo(wide.at.width);
    for (const { at, cover } of [wide, narrow]) {
      expect(at.x).toBeGreaterThanOrEqual(CARD.x);
      expect(cover.x).toBeGreaterThanOrEqual(CARD.x);
    }
  });

  it("leaves it to a number where the cards print no icons for it, or they are covered", () => {
    expect(damageIcons(spot, 0, 1)).toBeNull();
    expect(damageIcons(spot, 4, 1)).toBeNull();
    expect(damageIcons({ ...spot, damageCovered: true }, 2, 1)).toBeNull();
  });
});

describe("which cards show their own printed stats", () => {
  const tile = (label: StatTile["label"], printed: string | undefined, value: string, star = false): StatTile => ({
    label,
    value,
    bonus: Number(value) - Number(printed) || 0,
    ...(printed === undefined ? {} : { printed }),
    ...(star ? { star } : {}),
  });
  const kind = (...stats: StatTile[]) => printedKindOf({ stats, cardType: "minion" });

  it("needs a face that is up, and a picture for each changed number", () => {
    expect(kind(tile("ATK", "2", "5"), tile("SCH", "1", "1"))).toBe("enemy");
    expect(kind(tile("ATK", undefined, "1"), tile("SCH", undefined, "1"))).toBeNull();
    expect(kind(tile("ATK", "2", "15"))).toBe("enemy");
    expect(kind(tile("ATK", "2", "16"))).toBeNull();
    // The starred numbers stop at 9; one the card prints itself needs none.
    expect(kind(tile("ATK", "2", "9", true))).toBe("enemy");
    expect(kind(tile("ATK", "2", "10", true))).toBeNull();
    expect(kind(tile("ATK", "10", "10", true))).toBe("enemy");
  });

  it("says an ally's damage only where the printed icons do not", () => {
    const ally = (live: number, value = "1") =>
      ({
        instanceId: "ally",
        cardType: "ally",
        stats: [tile("THW", "1", value)],
        consequential: { thwart: live },
        printedConsequential: { attack: 1, thwart: 1 },
      }) as unknown as CharacterPanel;
    const seen = { stat: "THW", damageCovered: false } as const;
    expect(damageToSay(ally(1), seen)).toBeNull();
    expect(damageToSay(ally(0), seen)).toBe(0);
    expect(damageToSay(ally(1), { ...seen, damageCovered: true })).toBe(1);
    expect([ally(1), ally(0), ally(1, "2")].map(saysItAll)).toEqual([true, false, false]);
    const spots = printedStatSpots(CARD, "ally", ["THW"], ALLY, OPEN)!;
    const right = (panel: CharacterPanel) => {
      const [taken] = printedObstacles(spots, panel);
      return taken!.x + taken!.width;
    };
    expect(right(ally(1, "12"))).toBeGreaterThanOrEqual(spots[0]!.chip.x + spots[0]!.chip.width);
    expect(right(ally(1))).toBeLessThan(right(ally(1, "12")));
    // The chip's plate stands half its height over its middle, which on a small burst is above the burst itself.
    const [taken] = printedObstacles(spots, ally(1, "12"));
    expect(taken!.y).toBeLessThanOrEqual(spots[0]!.chip.y - 7);
  });
});
