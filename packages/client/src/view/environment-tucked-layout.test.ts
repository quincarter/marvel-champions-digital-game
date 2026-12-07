import { describe, expect, test } from "vitest";
import {
  compactTuckedAndAttachedRooms,
  environmentAttachmentStrips,
  environmentCompactLayout,
  environmentStripLayout,
  isCompactEnvironment,
  tuckedFanLayout,
} from "./environment-layout.js";
import { CARD_ASPECT, rectsOverlap, type Rect } from "./layout.js";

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
    // Six environments in a 360px phone's Enemies tab on the iPhone SE, 100px above the zone's foot: one scrolling
    // row of short tiles. Routed's environment carries counters and tucked villains; `drawEnvironment` gives the fan
    // the band between the title and the counter chips.
    const tile = environmentStripLayout({ x: 10, y: 0 }, 340, 100, 6, 0, 88).slots[0]!;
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

  test("tucked cards and attachments on a compact tile stay inside it, apart (issue #1310 review)", () => {
    const inside = (rect: Rect, box: Rect): boolean =>
      rect.x >= box.x - 1e-6 &&
      rect.y >= box.y - 1e-6 &&
      rect.x + rect.width <= box.x + box.width + 1e-6 &&
      rect.y + rect.height <= box.y + box.height + 1e-6;
    for (const height of [60, 70, 80, 95]) {
      for (const width of [110, 133, 170]) {
        for (const counters of [[], ["INFAMY"], ["INFAMY", "MADNESS"]]) {
          for (const [tucked, attached] of [
            [2, 1],
            [1, 0],
            [0, 2],
          ] as const) {
            const tile: Rect = { x: 10, y: 0, width, height };
            const inner: Rect = { x: tile.x + 3, y: tile.y + 3, width: tile.width - 6, height: tile.height - 6 };
            // As `drawEnvironment` cuts the band on a compact tile.
            const layout = environmentCompactLayout(tile, counters, true);
            const top = layout.title.y + layout.title.height + 3;
            const bottom = (layout.counters[0]?.y ?? tile.y + tile.height - 3) - 3;
            const band: Rect = { x: inner.x, y: top, width: inner.width, height: bottom - top };
            const rooms = compactTuckedAndAttachedRooms(band, inner, tucked, attached);
            const fan = tuckedFanLayout(rooms.fan, tucked, CARD_ASPECT);
            const strips = environmentAttachmentStrips(rooms.attachments, attached);
            const what = `${width}x${height}, ${counters.length} counters, ${tucked} tucked, ${attached} attached`;
            // At least one strip per environment with attachments: on a short band one strip stands for them all.
            expect(strips.length > 0).toBe(attached > 0);
            for (const strip of strips) {
              expect(inside(strip, tile), what).toBe(true);
              expect(strip.height, what).toBeGreaterThanOrEqual(14);
            }
            if (tucked > 0) {
              expect(fan, what).not.toBeNull();
              expect(inside(fan!.badge, tile), what).toBe(true);
              expect(fan!.badge.height, what).toBeGreaterThanOrEqual(14);
              for (const card of fan!.cards) expect(inside(card, tile), what).toBe(true);
              for (const strip of strips) expect(rectsOverlap(fan!.badge, strip), what).toBe(false);
            }
          }
        }
      }
    }
  });
});
