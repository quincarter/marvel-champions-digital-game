import { describe, expect, it } from "vitest";
import { TABLE_LAYOUTS } from "../table-layouts/index.js";
import {
  BESIDE_RANK,
  besideSchemesRoom,
  environmentsInRow,
  fitsPlaceTile,
  followRow,
  sideSchemeLie,
  sideGroupLeast,
  tileSchemeRows,
  WIDE_TILE,
  type BesideItem,
  type BesideSchemesInput,
  pileTilesBeside,
} from "./beside-schemes.js";
import type { EnvironmentPanel } from "./board-model.js";
import { cardsPlace, headingBeside } from "./card-group.js";
import { formFactorFor, rectsOverlap, type Rect } from "./layout.js";

const env = (over: Partial<EnvironmentPanel> = {}): EnvironmentPanel =>
  ({ place: "place", counters: [], attachments: [], tuckedCount: 0, ...over }) as unknown as EnvironmentPanel;

const place: BesideItem = { goal: false, rank: BESIDE_RANK.other };
const goal: BesideItem = { goal: true, rank: BESIDE_RANK.goal };
const captive: BesideItem = { goal: false, rank: BESIDE_RANK.captive };
const places = (count: number): readonly BesideItem[] => Array.from({ length: count }, () => place);

const SCREENS = [
  [375, 667],
  [412, 924],
  [768, 1024],
  [1024, 768],
  [1280, 720],
  [1440, 900],
  [667, 375],
  [860, 360],
] as const;

/** The schemes' place of every table that draws loose cards, at each screen and player count. */
async function schemeZones() {
  const zones: { name: string; rect: Rect; across: boolean; shares: boolean }[] = [];
  for (const entry of TABLE_LAYOUTS) {
    const layout = await entry.load();
    for (const [width, height] of SCREENS)
      for (const playerCount of [1, 2, 3, 4]) {
        const viewport = { x: 0, y: 0, width, height };
        const placed = layout.place({
          formFactor: formFactorFor(width, height),
          viewport,
          area: viewport,
          options: { playerCount },
        });
        if (!placed.looseCards || !placed.zones.threat) continue;
        const name = `${entry.id} ${width}x${height} ${playerCount}p`;
        const across = placed.schemesAcross === true;
        zones.push({ name, rect: placed.zones.threat, across, shares: placed.pictureTiles === true });
      }
  }
  return zones;
}

const inside = (inner: Rect, outer: Rect): boolean =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;

const filled = (slots: readonly (Rect | null)[]): Rect[] => slots.filter((slot): slot is Rect => slot !== null);

describe("wide tiles beside the schemes", () => {
  it("takes a place, show or ship with nothing on it and no more than two counters", () => {
    expect(fitsPlaceTile(env())).toBe(true);
    const { place: _place, ...other } = env();
    expect(fitsPlaceTile(other as EnvironmentPanel)).toBe(false);
    expect(fitsPlaceTile(env({ goal: {} as never }))).toBe(false);
    expect(fitsPlaceTile(env({ counters: [{}, {}, {}] as never }))).toBe(false);
    expect(fitsPlaceTile(env({ attachments: [{}] as never }))).toBe(false);
    expect(fitsPlaceTile(env({ tuckedCount: 1 }))).toBe(false);
  });

  it("splits strip, places and schemes with nothing lying over anything, at every size", async () => {
    const zones = await schemeZones();
    expect(zones.length).toBeGreaterThan(40);
    const mixes = [places(1), places(2), places(3), [goal, place]];
    for (const { name, rect, across, shares } of zones)
      for (const sides of [0, 1, 2, 3, 4])
        for (const chips of [0, 1])
          for (const items of mixes) {
            const at = `${name}, ${sides} sides, ${chips} chips, ${items.length} items`;
            const input = { across, shares, mains: 1, sides, chips };
            const room = besideSchemesRoom(rect, items, input);
            const slots = filled(room.slots);
            if (slots.length === 0) {
              expect(room.rest, at).toEqual(rect);
              continue;
            }
            const parts = [room.rest, ...slots, ...[room.strip, room.sideRow].filter((each) => each !== null)];
            parts.forEach((part, index) => {
              expect(inside(part, rect), at).toBe(true);
              for (const other of parts.slice(index + 1)) expect(rectsOverlap(part, other), at).toBe(false);
            });
            const hasGoal = items.some((item, index) => item.goal && room.slots[index]);
            for (const slot of slots) {
              expect(slot.width, at).toBeGreaterThanOrEqual(WIDE_TILE.least);
              expect(slot.height, at).toBeGreaterThanOrEqual(hasGoal ? WIDE_TILE.goalLowest : WIDE_TILE.lowest);
            }
            // The main scheme's own height, after the side schemes have taken theirs.
            const squeezed = across && room.rest.width < rect.width;
            const rows = shares ? tileSchemeRows(room.rest, 1, room.sideRow ? 0 : sides, across, squeezed) : null;
            const main = rows ? rows.mains.slots[0]!.height : room.rest.height;
            expect(main, at).toBeGreaterThanOrEqual(across ? WIDE_TILE.lowest : 64);
            if (!rows || sides === 0) continue;
            // Every side scheme is read: a tile of its own, or a numbered strip of the stack.
            const area = room.sideRow ?? rows.sideArea;
            expect(area.width, at).toBeGreaterThanOrEqual(sideGroupLeast(sides, area.height));
            // The cards lie in what the heading leaves them.
            const cards = cardsPlace(area, headingBeside(area));
            const lie = sideSchemeLie(cards, {
              count: sides,
              front: 0,
              aspect: 1,
              numbered: true,
              readable: 120,
              opened: false,
            });
            expect(lie.mode, at).not.toBe("small");
            for (const card of lie.cards) expect(card.shown.width, at).toBeGreaterThanOrEqual(24);
            expect(lie.cards.find((card) => card.front)!.shown.width, at).toBeGreaterThanOrEqual(62);
          }
  });

  it("has room for one and two places beside a lone main scheme at every size, with the scenario's strip too", async () => {
    for (const { name, rect, across, shares } of await schemeZones())
      for (const count of [1, 2])
        for (const chips of [0, 1]) {
          // On the lowest of these the scenario's strip and two tiles cannot both have a place under the schemes.
          if (!across && chips > 0 && count > 1) continue;
          const input = { across, shares, mains: 1, sides: 0, chips };
          const room = besideSchemesRoom(rect, places(count), input);
          expect(filled(room.slots), `${name}, ${count}, ${chips}`).toHaveLength(count);
        }
  });

  it("keeps a place's zone when a side scheme comes out on a table of tiles", async () => {
    for (const { name, rect, across, shares } of await schemeZones()) {
      if (!shares) continue;
      for (const chips of [0, 1]) {
        const slot = (sides: number) =>
          besideSchemesRoom(rect, places(1), { across, shares, mains: 1, sides, chips }).slots[0];
        const lone = slot(0);
        for (const sides of [1, 3]) {
          const at = `${name}, ${sides} sides, ${chips} chips`;
          // Too narrow for a tile, the main scheme where it shares the row, the side schemes' group and the chips:
          // the place goes back among the cards. A column's row is 58 high where the main scheme keeps its 64.
          const low = rect.height - 58 - 6 >= 64 ? 58 : 46;
          const taken = across
            ? 96 + 6 + WIDE_TILE.least + 2 * 6 + sideGroupLeast(sides, rect.height) + chips * (54 + 8)
            : WIDE_TILE.least + 6 + sideGroupLeast(sides, low) + chips * (54 + 6);
          if (rect.width < taken) {
            expect(slot(sides), at).toBeNull();
            continue;
          }
          expect(slot(sides), at).not.toBeNull();
          if (across) expect(slot(sides)!.height, at).toBe(lone!.height);
          else expect(slot(sides)!.y + slot(sides)!.height, at).toBe(lone!.y + lone!.height);
        }
      }
    }
  });

  it("gives what room there is to the most important first", () => {
    const area = { x: 0, y: 0, width: 190, height: 70 };
    const input: BesideSchemesInput = { across: true, mains: 1, sides: 0 };
    const now: BesideItem = { goal: false, rank: BESIDE_RANK.now };
    const room = besideSchemesRoom(area, [place, place, now], input);
    expect(room.slots.map((slot) => slot !== null)).toEqual([false, false, true]);
  });

  it("never makes a goal tile lower than its count needs", () => {
    const column = { x: 0, y: 0, width: 300, height: 120 };
    const input: BesideSchemesInput = { across: false, shares: true, mains: 1, sides: 0 };
    expect(besideSchemesRoom(column, [place], input).slots[0]!.height).toBe(46);
    // The goal has no room, and the place takes what it can.
    const [tile, strip] = besideSchemesRoom(column, [goal, place], input).slots;
    expect(tile).toBeNull();
    expect(strip!.height).toBe(46);
  });

  it("has a place for a captive even where a goal is given none, inside the schemes' room", () => {
    for (const [area, across, sides] of [
      [{ x: 40, y: 70, width: 390, height: 70 }, true, 3],
      [{ x: 40, y: 70, width: 200, height: 90 }, false, 0],
    ] as const) {
      const input: BesideSchemesInput = { across, mains: 1, sides };
      expect(besideSchemesRoom(area, [goal], input).slots).toEqual([null]);
      const { rest, slots } = besideSchemesRoom(area, [captive, goal], input);
      expect(slots[1]).toBeNull();
      expect(slots[0]!.width).toBeGreaterThanOrEqual(50);
      expect(slots[0]!.x).toBeGreaterThanOrEqual(rest.x + rest.width);
      expect(slots[0]!.x + slots[0]!.width).toBeLessThanOrEqual(area.x + area.width);
    }
  });

  it("gives a captive his place ahead of any place or goal, clear of the schemes, at every size", async () => {
    let together = 0;
    for (const { name, rect, across, shares } of await schemeZones())
      for (const sides of [0, 1, 3])
        for (const chips of [0, 1])
          for (const count of [1, 2]) {
            const at = `${name}, ${sides} sides, ${chips} chips, ${count} captives`;
            const input = { across, shares, mains: 1, sides, chips };
            const now: BesideItem = { goal: false, rank: BESIDE_RANK.now };
            const items = [...Array.from({ length: count }, () => captive), now, goal];
            const room = besideSchemesRoom(rect, items, input);
            const slots = filled(room.slots);
            expect(filled(room.slots.slice(0, count)), at).toHaveLength(count);
            together += slots.length > count ? 1 : 0;
            const parts = [room.rest, ...slots, ...[room.strip, room.sideRow].filter((each) => each !== null)];
            parts.forEach((part, index) => {
              expect(inside(part, rect), at).toBe(true);
              for (const other of parts.slice(index + 1)) expect(rectsOverlap(part, other), at).toBe(false);
            });
            for (const slot of slots) expect(slot.height, at).toBeGreaterThanOrEqual(Math.min(rect.height, 54));
            if (!shares) continue;
            // Whatever is left, the schemes are laid in it.
            const squeezed = across && room.rest.width < rect.width;
            const rows = tileSchemeRows(room.rest, 1, room.sideRow ? 0 : sides, across, squeezed);
            const main = (rows.together ?? rows.mains).slots[0]!;
            expect(main.width, at).toBeGreaterThan(0);
            expect(inside(main, room.rest), at).toBe(true);
          }
    expect(together).toBeGreaterThan(0);
  });

  it("keeps a captive's wide tile under a column of schemes as more side schemes come out", async () => {
    let columns = 0;
    for (const { name, rect, across, shares } of await schemeZones()) {
      // Under this the main scheme and a tile are all there is height for.
      if (across || rect.height < 180) continue;
      columns += 1;
      for (const sides of [1, 2, 3, 4])
        for (const chips of [0, 1])
          for (const count of [1, 2]) {
            const input = { across, shares, mains: 1, sides, chips };
            const { slots } = besideSchemesRoom(
              rect,
              Array.from({ length: count }, () => captive),
              input,
            );
            const at = `${name}, ${sides} sides, ${chips} chips, ${count} captives`;
            for (const slot of slots) expect(slot!.width, at).toBeGreaterThanOrEqual(WIDE_TILE.least);
          }
    }
    expect(columns).toBeGreaterThan(5);
  });
  it("moves a row's tiles up to where its schemes end", () => {
    const slots = [{ x: 500, y: 0, width: 100, height: 60 }, null];
    expect(followRow(slots, 400)[0]!.x).toBe(406);
    expect(followRow(slots, 494)[0]!.x).toBe(500);
  });

  it("leaves in the villain's row what the schemes do not take", () => {
    const content = { environments: 3, mains: 1, sides: 0, beside: places(2) };
    const look = { across: true };
    expect(environmentsInRow(content, { x: 0, y: 0, width: 900, height: 100 }, look)).toBe(1);
    expect(environmentsInRow(content, { x: 0, y: 0, width: 150, height: 100 }, look)).toBe(3);
    // A captive takes his room from the places, and is none of the environments himself.
    const held = { ...content, beside: [captive, ...places(2)] };
    expect(environmentsInRow(held, { x: 0, y: 0, width: 900, height: 100 }, look)).toBe(1);
    expect(environmentsInRow(held, { x: 0, y: 0, width: 200, height: 100 }, look)).toBe(3);
  });
});

describe("pileTilesBeside", () => {
  const zone = { x: 10, y: 50, width: 264, height: 200 };

  it("stands them at the end of a lone main scheme", () => {
    const at = pileTilesBeside(zone, { mains: 1, sides: 0, piles: 1 })!;
    expect(at.schemes.width).toBeGreaterThanOrEqual(170);
    expect(at.strip.x).toBeGreaterThan(at.schemes.x + at.schemes.width);
    expect(at.strip.x + at.strip.width).toBe(zone.x + zone.width);
    const [main] = tileSchemeRows(at.schemes, 1, 0, false).mains.slots;
    expect(at.strip.y + at.strip.height, "level with the scheme's foot").toBe(main!.y + main!.height);
  });

  it("shares the side schemes' row, under the main scheme", () => {
    const at = pileTilesBeside(zone, { mains: 1, sides: 1, piles: 2 })!;
    expect(at.sideRow!.y).toBeGreaterThan(at.schemes.y + at.schemes.height);
    expect(at.strip.x).toBeGreaterThan(at.sideRow!.x + at.sideRow!.width);
    expect(at.strip.y).toBe(at.sideRow!.y);
  });

  it("leaves chips where the schemes would pay for it", () => {
    expect(pileTilesBeside(zone, { mains: 1, sides: 3, piles: 2 })).toBeNull();
    expect(pileTilesBeside({ ...zone, width: 200 }, { mains: 1, sides: 0, piles: 1 })).toBeNull();
    expect(pileTilesBeside(zone, { mains: 2, sides: 0, piles: 1 })).toBeNull();
  });
});
