import { describe, expect, test } from "vitest";
import {
  environmentCompactLayout,
  environmentStripPlan,
  environmentStripSlots,
  isCompactEnvironment,
  tuckedFanLayout,
} from "./environment-layout.js";
import { CARD_ASPECT } from "./layout.js";

const ROOM = { x: 100, y: 40, width: 150, height: 50 };

describe("tuckedFanLayout", () => {
  test("nothing tucked, nothing drawn", () => {
    expect(tuckedFanLayout(ROOM, 0, CARD_ASPECT)).toBeNull();
  });

  test("one card sits at the right edge of the room, its badge to the left", () => {
    const fan = tuckedFanLayout(ROOM, 1, CARD_ASPECT)!;
    expect(fan.cards).toHaveLength(1);
    expect(fan.cards[0]).toMatchObject({ height: 48, width: 34, x: 216, y: 41 });
    expect(fan.badge.x + fan.badge.width).toBeLessThan(fan.cards[0]!.x);
    expect(fan.badge.x).toBeGreaterThanOrEqual(ROOM.x);
  });

  test("three cards keep their order, overlap to fit and stay inside the room", () => {
    const fan = tuckedFanLayout(ROOM, 3, CARD_ASPECT)!;
    expect(fan.cards.map((c) => c.x)).toEqual([...fan.cards.map((c) => c.x)].sort((a, b) => a - b));
    for (const card of fan.cards) {
      expect(card.x).toBeGreaterThanOrEqual(ROOM.x + 64);
      expect(card.x + card.width).toBeLessThanOrEqual(ROOM.x + ROOM.width);
    }
    expect(fan.badge.x).toBeGreaterThanOrEqual(ROOM.x);
  });

  test("a band too short or too narrow to read a card keeps the badge alone, inside the band", () => {
    for (const room of [
      { ...ROOM, height: 20 },
      { ...ROOM, width: 80 },
    ]) {
      const fan = tuckedFanLayout(room, 1, CARD_ASPECT)!;
      expect(fan.cards).toEqual([]);
      expect(fan.badge.width).toBeGreaterThan(0);
      expect(fan.badge.x).toBeGreaterThanOrEqual(room.x);
      expect(fan.badge.y).toBeGreaterThanOrEqual(room.y);
      expect(fan.badge.y + fan.badge.height).toBeLessThanOrEqual(room.y + room.height);
    }
  });

  test("a compact tile with counters and tucked cards still lays out the badge (issue #1310)", () => {
    // Six environments in a 340x187 phone strip: two rows of three 80px tiles (`environmentStripPlan`). Routed's
    // environment carries counters and tucked villains; `drawEnvironment` gives the fan the band between the title and
    // the counter chips.
    const plan = environmentStripPlan(340, 187, 6, 0, 88);
    const tile = environmentStripSlots({ x: 10, y: 0 }, 340, 6, plan.tileHeight, plan.perRow)[0]!;
    expect(isCompactEnvironment(tile)).toBe(true);
    const layout = environmentCompactLayout(tile, ["INFAMY", "MADNESS"], true);
    const top = layout.title.y + layout.title.height + 3;
    const bottom = layout.counters[0]!.y - 3;
    const fan = tuckedFanLayout(
      { x: tile.x + 3, y: top, width: tile.width - 6, height: bottom - top },
      2,
      CARD_ASPECT,
    )!;
    expect(fan).not.toBeNull();
    expect(fan.badge.height).toBeGreaterThanOrEqual(14);
    expect(fan.badge.x).toBeGreaterThanOrEqual(tile.x);
    expect(fan.badge.x + fan.badge.width).toBeLessThanOrEqual(tile.x + tile.width);
    expect(fan.badge.y).toBeGreaterThanOrEqual(tile.y);
    expect(fan.badge.y + fan.badge.height).toBeLessThanOrEqual(tile.y + tile.height);
  });
});
