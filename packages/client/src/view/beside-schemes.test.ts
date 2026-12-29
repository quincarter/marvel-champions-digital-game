import { describe, expect, it } from "vitest";
import { TABLE_LAYOUTS } from "../table-layouts/index.js";
import { besideSchemesRoom, fitsPlaceStrip, PLACE_STRIP } from "./beside-schemes.js";
import type { EnvironmentPanel } from "./board-model.js";
import { formFactorFor, rectsOverlap, type Rect } from "./layout.js";

const env = (over: Partial<EnvironmentPanel> = {}): EnvironmentPanel =>
  ({ counters: [], attachments: [], tuckedCount: 0, ...over }) as unknown as EnvironmentPanel;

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
  const zones: { name: string; rect: Rect; across: boolean }[] = [];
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
        const across = placed.schemesAcross === true;
        const name = `${entry.id} ${width}x${height} ${playerCount}p`;
        zones.push({ name, rect: placed.zones.threat, across });
      }
  }
  return zones;
}

const inside = (inner: Rect, outer: Rect): boolean =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;

describe("place strips beside the schemes", () => {
  it("keeps as a card one with a goal, three counts, or cards on or under it", () => {
    expect(fitsPlaceStrip(env())).toBe(true);
    expect(fitsPlaceStrip(env({ goal: {} as never }))).toBe(false);
    expect(fitsPlaceStrip(env({ counters: [{}, {}, {}] as never }))).toBe(false);
    expect(fitsPlaceStrip(env({ attachments: [{}] as never }))).toBe(false);
    expect(fitsPlaceStrip(env({ tuckedCount: 1 }))).toBe(false);
  });

  it("never lies over the schemes, leaves them readable, and gives every environment a strip or none", async () => {
    const zones = await schemeZones();
    expect(zones.length).toBeGreaterThan(40);
    for (const { name, rect, across } of zones)
      for (let schemes = 1; schemes <= 4; schemes += 1)
        for (let count = 1; count <= 3; count += 1) {
          const at = `${name}, ${schemes} schemes, ${count} places`;
          const sides = schemes - 1;
          const room = besideSchemesRoom(rect, { tiles: 0, places: count }, { across, mains: 1, sides });
          if (room.places.length === 0) {
            expect(room.rest, at).toEqual(rect);
            continue;
          }
          expect(room.places, at).toHaveLength(count);
          expect(inside(room.rest, rect), at).toBe(true);
          if (across) expect(room.rest.width, at).toBeGreaterThanOrEqual(130 + sides * 96);
          else expect(room.rest.height, at).toBeGreaterThanOrEqual(64 + sides * 44);
          room.places.forEach((slot, index) => {
            expect(inside(slot, rect), at).toBe(true);
            expect(slot.width, at).toBeGreaterThanOrEqual(PLACE_STRIP.least);
            expect(slot.height, at).toBeGreaterThanOrEqual(PLACE_STRIP.lowest);
            expect(rectsOverlap(slot, room.rest), at).toBe(false);
            for (const other of room.places.slice(index + 1)) expect(rectsOverlap(slot, other), at).toBe(false);
          });
        }
  });

  it("has room for one and two places beside a lone main scheme at every screen and player count", async () => {
    for (const { name, rect, across } of await schemeZones())
      for (const count of [1, 2])
        expect(
          besideSchemesRoom(rect, { tiles: 0, places: count }, { across, mains: 1, sides: 0 }).places,
          `${name}, ${count}`,
        ).toHaveLength(count);
  });

  it("stands the strips right after a row's schemes, the two centred, as tall as they are", () => {
    const area = { x: 100, y: 50, width: 800, height: 100 };
    const room = besideSchemesRoom(
      area,
      { tiles: 0, places: 1 },
      { across: true, mains: 1, sides: 0, rowWidth: () => 300 },
    );
    const [slot] = room.places;
    expect(slot!.height).toBe(area.height);
    expect(slot!.x).toBe(room.rest.x + room.rest.width + 6);
    expect(room.rest.x - area.x).toBeCloseTo(area.x + area.width - (slot!.x + slot!.width), -1);
  });

  it("lies under a column of whole cards at the side they stand, about a card wide", () => {
    const area = { x: 100, y: 50, width: 600, height: 300 };
    for (const cardsAt of ["start", "end"] as const) {
      const input = { across: false, mains: 1, sides: 0, cardsAt };
      const [slot] = besideSchemesRoom(area, { tiles: 0, places: 1 }, input).places;
      expect(slot!.width).toBe(260);
      expect(cardsAt === "start" ? slot!.x : slot!.x + slot!.width).toBe(cardsAt === "start" ? 100 : 700);
    }
  });

  it("stands a narrow strip tall enough for two rows of plates, where the schemes can spare it", () => {
    const input = { across: false, mains: 1, sides: 0, cardsAt: "start" as const };
    const heightIn = (height: number) =>
      besideSchemesRoom({ x: 0, y: 0, width: 210, height }, { tiles: 0, places: 2 }, input).places[0]?.height;
    expect(heightIn(180)).toBe(58);
    expect(heightIn(120)).toBe(46);
  });

  it("gives the goal tiles their own room where the places have none", () => {
    const low = { x: 0, y: 0, width: 600, height: 300 };
    const room = besideSchemesRoom(
      { ...low, width: 250, height: 190 },
      { tiles: 1, places: 3 },
      { across: false, mains: 1, sides: 0 },
    );
    expect(room.places).toHaveLength(0);
    expect(room.tiles).toHaveLength(1);
    const both = besideSchemesRoom(low, { tiles: 1, places: 1 }, { across: false, mains: 1, sides: 0 });
    expect([both.tiles.length, both.places.length]).toEqual([1, 1]);
  });
});
