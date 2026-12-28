import { describe, expect, it } from "vitest";
import { rectsOverlap, type Rect } from "./layout.js";
import { pictureTilePlan, type TilePlate } from "./picture-tile.js";
import {
  ALLY_TILE,
  apartPlaces,
  controlsRoom,
  enemyTiles,
  groupsLeast,
  restTiles,
  schemeTiles,
  tileGrid,
  tileRows,
} from "./tile-rows.js";

const PHONES: readonly (readonly [string, Rect])[] = [
  ["iPhone SE", { x: 12, y: 80, width: 300, height: 104 }],
  ["Pixel", { x: 12, y: 80, width: 340, height: 160 }],
  ["sideways", { x: 12, y: 40, width: 250, height: 110 }],
];
const inside = (inner: Rect, outer: Rect): boolean =>
  inner.x >= outer.x - 0.5 &&
  inner.y >= outer.y - 0.5 &&
  inner.x + inner.width <= outer.x + outer.width + 0.5 &&
  inner.y + inner.height <= outer.y + outer.height + 0.5;

const apart = (rects: readonly Rect[]): boolean =>
  rects.every((rect, index) => rects.slice(index + 1).every((other) => !rectsOverlap(rect, other)));

describe.each(PHONES)("rows of picture tiles: %s", (_name, area) => {
  it("keeps three minions in sight, clear of each other, beside what lies with the villain", () => {
    const at = enemyTiles(area, 3, 2);
    const all = [at.extras!, ...at.rows.slots];
    expect(apart(all)).toBe(true);
    for (const slot of all) expect(inside(slot, area)).toBe(true);
  });

  it("leaves room for the minions however much lies with the villain", () => {
    const at = enemyTiles(area, 5, 12);
    expect(at.enemies.width).toBeGreaterThan(area.width / 2);
    expect(at.extras).not.toBeNull();
  });

  it("lays the side schemes under the main one", () => {
    const at = schemeTiles(area, 1, 3);
    expect(apart([...at.mains.slots, ...at.sides.slots])).toBe(true);
    for (const slot of [...at.mains.slots, ...at.sides.slots]) expect(inside(slot, area)).toBe(true);
  });

  it("folds the rest into a tile a group only once the cards no longer fit", () => {
    const few = restTiles(area, [{ kind: "upgrade", count: 3 }], true);
    expect(few.mode).toBe("cards");
    const many = restTiles(
      area,
      [
        { kind: "upgrade", count: 16 },
        { kind: "support", count: 10 },
      ],
      true,
    );
    if (many.mode !== "groups") throw new Error("expected groups");
    expect(apart(many.groups.map((group) => group.rect))).toBe(true);
    expect(restTiles(area, [{ kind: "upgrade", count: 30 }], false).mode).toBe("cards");
  });
});

describe("tiles in a column beside the villain's", () => {
  const column: Rect = { x: 6, y: 255, width: 176, height: 255 };

  it.each([
    [1, 0],
    [3, 0],
    [6, 2],
    [2, 9],
    [0, 3],
  ])("keeps %i enemies and %i of the villain's other cards apart and in it", (enemies, extras) => {
    const at = enemyTiles(column, enemies, extras, true);
    const others = at.extraTiles.length > 0 ? at.extraTiles : at.extras ? [at.extras] : [];
    const all = [...at.rows.slots, ...others];
    expect(at.rows.slots).toHaveLength(enemies);
    expect(at.rows.scrolls).toBe(false);
    expect(apart(all)).toBe(true);
    for (const slot of all) expect(inside(slot, column)).toBe(true);
  });

  it("keeps four allies in sight over the rest, with every other card a press away", () => {
    const piles: Rect = { x: 6, y: 466, width: 92, height: 44 };
    const at = apartPlaces(column, piles, 4, 21);
    const allies = tileGrid(at.allies, 4, ALLY_TILE);
    expect(allies.scrolls).toBe(false);
    const groups = restTiles(at.rest, [{ kind: "upgrade", count: 21 }], true, true);
    if (groups.mode !== "groups") throw new Error("expected groups");
    const all = [...allies.slots, ...groups.groups.map((group) => group.rect), at.controls!, piles];
    expect(apart(all)).toBe(true);
    for (const rect of all) expect(inside(rect, column)).toBe(true);
  });

  it("keeps the main scheme in sight however many side schemes stand in its row", () => {
    const at = schemeTiles({ x: 6, y: 190, width: 363, height: 54 }, 1, 9, true);
    expect(at.mains.slots[0]!.width).toBeGreaterThanOrEqual(110);
    expect(at.sides.scrolls).toBe(true);
    expect(rectsOverlap(at.mainArea, at.sideArea)).toBe(false);
  });

  it("keeps three main schemes in the zone, over any side schemes", () => {
    for (const sides of [0, 3]) {
      const zone: Rect = { x: 12, y: 50, width: 232, height: 126 };
      const at = schemeTiles(zone, 3, sides);
      expect(at.together).toBeUndefined();
      const all = [...at.mains.slots, ...at.sides.slots];
      for (const slot of all) expect(inside(slot, zone)).toBe(true);
      expect(apart(all)).toBe(true);
    }
  });

  it("narrows the main scheme before a side scheme goes out of sight, and never scrolls a single one away", () => {
    const team = schemeTiles({ x: 0, y: 0, width: 204, height: 44 }, 1, 2, true);
    expect(team.sides.scrolls).toBe(false);
    for (const slot of team.sides.slots) expect(inside(slot, team.sideArea)).toBe(true);
    const row: Rect = { x: 0, y: 0, width: 104, height: 44 };
    const least = schemeTiles(row, 1, 1, true);
    expect(least.together).toBeUndefined();
    expect(inside(least.mains.slots[0]!, row)).toBe(true);
    expect(rectsOverlap(least.mainArea, least.sideArea)).toBe(false);
  });

  it("gives each group a tile wide enough to press, however few cards it holds", () => {
    const groups = restTiles(
      { x: 0, y: 0, width: 85, height: 60 },
      [
        { kind: "upgrade", count: 14 },
        { kind: "support", count: 2 },
      ],
      true,
      true,
    );
    if (groups.mode !== "groups") throw new Error("expected groups");
    for (const { rect } of groups.groups) expect(rect.width).toBeGreaterThanOrEqual(40);
  });

  it("narrows the allies for a tile of each group, while every ally still shows", () => {
    const row: Rect = { x: 0, y: 0, width: 360, height: 90 };
    const needs = { width: groupsLeast(3), keep: false };
    const at = apartPlaces(row, null, 3, 9, 46, needs);
    expect(at.rest.width).toBeGreaterThanOrEqual(needs.width);
    expect(tileRows(at.allies, 3, ALLY_TILE).scrolls).toBe(false);
    // Too narrow for both: the allies stay, and "All" shows the rest.
    expect(apartPlaces({ ...row, width: 280 }, null, 3, 9, 46, needs).rest.width).toBe(0);
  });

  it("keeps the place of a second deck, which no sheet shows, beside the allies", () => {
    const row: Rect = { x: 0, y: 0, width: 172, height: 49 };
    const piles: Rect = { x: 112, y: 0, width: 60, height: 49 };
    expect(apartPlaces(row, piles, 1, 3, 46).rest.width).toBe(0);
    const at = apartPlaces({ ...row, width: 180 }, null, 2, 3, 46, { width: 64, keep: true });
    expect(at.rest.width).toBeGreaterThanOrEqual(64);
    expect(at.allies.width).toBeGreaterThanOrEqual(ALLY_TILE.minWidth - 1);
  });

  it.each([
    [2, 0],
    [2, 3],
    [4, 0],
    [4, 3],
  ])("keeps %i main schemes with %i side schemes in the row, or has them all scroll", (mains, sides) => {
    for (const width of [204, 363, 400]) {
      const row: Rect = { x: 6, y: 190, width, height: 50 };
      const at = schemeTiles(row, mains, sides, true);
      if (at.together) {
        expect(at.together.slots).toHaveLength(mains + sides);
        expect(at.together.scrolls).toBe(true);
        continue;
      }
      for (const slot of at.mains.slots) expect(inside(slot, at.mainArea)).toBe(true);
      expect(inside(at.mainArea, row)).toBe(true);
    }
  });

  it("keeps five enemies in sight with a card attached to the villain on a small phone", () => {
    const area: Rect = { x: 193, y: 316, width: 176, height: 152 };
    const at = enemyTiles(area, 5, 1, true);
    expect(at.rows.scrolls).toBe(false);
    expect(at.extraTiles).toHaveLength(1);
    expect(apart([...at.rows.slots, ...at.extraTiles])).toBe(true);
  });

  it.each([
    [155, 5],
    [117, 6],
    [207, 9],
    [53, 3],
  ])("keeps every enemy in sight in a small phone's column %ipx high: %i of them", (height, enemies) => {
    const area: Rect = { x: 193, y: 316, width: 176, height };
    const at = enemyTiles(area, enemies, 0, true);
    expect(at.rows.scrolls).toBe(false);
    for (const slot of at.rows.slots) expect(inside(slot, area)).toBe(true);
  });

  it("gives the allies their room before the rest, which folds: in a row, and more than their least in a column", () => {
    // An iPhone SE held sideways, with the two buttons at the row's end.
    const se: Rect = { x: 137, y: 200, width: 393, height: 80 };
    const { width: buttons } = controlsRoom(se, true);
    const row = apartPlaces(se, { x: 486, y: 200, width: 44, height: 80 }, 3, 21, buttons);
    expect(tileGrid(row.allies, 3, ALLY_TILE).scrolls).toBe(false);
    expect(row.rest.width).toBeGreaterThanOrEqual(113);
    const pixel: Rect = { x: 6, y: 330, width: 194, height: 390 };
    const at = apartPlaces(pixel, { x: 6, y: 665, width: 100, height: 55 }, 4, 21);
    expect(tileGrid(at.allies, 4, ALLY_TILE).slots[0]!.height).toBeGreaterThan(85);
    expect(at.rest.height).toBeGreaterThan(100);
  });

  it("keeps a lone ally whole on an upright phone while the villain phase takes the height", () => {
    const low: Rect = { x: 6, y: 300, width: 176, height: 140 };
    const at = apartPlaces(low, { x: 6, y: 398, width: 91, height: 42 }, 1, 6, 46);
    expect(tileGrid(at.allies, 1, ALLY_TILE).scrolls).toBe(false);
    expect(rectsOverlap(at.allies, at.rest)).toBe(false);
    expect(at.rest.width).toBeGreaterThan(100);
  });

  it.each([1, 2, 3])("keeps %i allies whole in a low column under a turn row", (allies) => {
    for (const height of [100, 105, 112]) {
      const low: Rect = { x: 6, y: 300, width: 176, height: height + 45 };
      const at = apartPlaces(low, { x: 6, y: 305 + height, width: 91, height: 40 }, allies, 6, 46);
      const { slots, scrolls } = tileGrid(at.allies, allies, ALLY_TILE);
      expect(scrolls, `${height}`).toBe(false);
      for (const slot of slots) expect(inside(slot, at.allies)).toBe(true);
    }
  });

  it("gives no card a sliver in a low row the villain's cards share", () => {
    for (const width of [172, 207, 216, 240]) {
      const row: Rect = { x: 137, y: 150, width, height: 49 };
      const room = controlsRoom(row, true);
      const piles: Rect = { x: 137 + width - 60, y: 150, width: 60, height: 49 };
      for (const [allies, rest] of [
        [1, 1],
        [4, 21],
      ] as const) {
        const at = apartPlaces(row, piles, allies, rest, room.width);
        expect(at.allies.height).toBe(49);
        expect(at.rest.width === 0 || at.rest.width >= 40, `${width}: ${at.rest.width}`).toBe(true);
        expect(at.allies.width).toBeGreaterThanOrEqual(ALLY_TILE.minWidth);
      }
    }
  });

  it("never draws one of the villain's other cards off his column", () => {
    for (const height of [120, 194, 260])
      for (let enemies = 1; enemies <= 7; enemies++)
        for (let extras = 1; extras <= 14; extras++) {
          const area: Rect = { x: 200, y: 300, width: 180, height };
          for (const slot of enemyTiles(area, enemies, extras, true).extraTiles) expect(inside(slot, area)).toBe(true);
        }
  });
});

describe("what a picture tile says", () => {
  const plan = (rect: Rect, over: Partial<Parameters<typeof pictureTilePlan>[0]> = {}) =>
    pictureTilePlan({
      rect,
      stats: [
        { label: "ATK", value: "3" },
        { label: "SCH", value: "2" },
      ],
      bar: true,
      hero: false,
      counters: 1,
      attachments: 4,
      plates: [
        { words: "Stunned", rank: 2 },
        { words: "guard", rank: 5 },
        { words: "toughness", rank: 5 },
        { words: "retaliate 1", rank: 5 },
      ],
      name: "Hydra Mercenary",
      ...over,
    });

  it.each([
    [62, 88],
    [76, 104],
    [110, 150],
  ])("lays nothing over anything else and counts what is left out, at %i by %i", (width, height) => {
    const rect: Rect = { x: 0, y: 0, width, height };
    const at = plan(rect);
    const plates = at.plates.filter((one): one is Rect => one !== null);
    const parts = [
      ...at.stats,
      ...at.counters,
      ...at.thumbs,
      ...plates,
      at.name.rect,
      at.bar!,
      ...(at.morePlates ? [at.morePlates.rect] : []),
    ];
    expect(apart(parts)).toBe(true);
    for (const part of parts) expect(inside(part, rect)).toBe(true);
    expect(at.stats).toHaveLength(2);
    expect(at.thumbs.length + (at.moreAttached?.count ?? 0)).toBe(4);
    if (plates.length < 4) expect(at.morePlates?.count).toBe(4 - plates.length);
  });

  const STATUSES: TilePlate[] = [
    { words: "STUNNED", short: "S", rank: 2 },
    { words: "CONFUSED", short: "C", rank: 2 },
    { words: "TOUGH", short: "T", rank: 2 },
    { words: "guard", rank: 5 },
  ];
  const HERO = { hero: true, stats: ["THW", "ATK", "DEF"].map((label) => ({ label, value: "2" })) };

  it.each([
    ["a hero while the villain phase is docked", 116, 72, HERO],
    ["a hero beside three teammates on a small phone held sideways", 97, 62, HERO],
    ["the lowest docked hero, upright with teammates", 116, 60, HERO],
    ["a hero upright on a small phone", 116, 100, HERO],
    ["a minion among six", 67, 52, {}],
    ["the narrowest minion", 56, 118, {}],
    ["a wide low minion", 103, 52, {}],
  ])("says every status and never drops a counter unsaid: %s", (_name, width, height, over) => {
    const rect: Rect = { x: 0, y: 0, width, height };
    const token = { x: width - 24, y: -6, width: 30, height: 30 };
    const at = plan(rect, { plates: STATUSES, counters: 2, ...over, ...("hero" in over ? { keep: [token] } : {}) });
    for (const index of [0, 1, 2]) expect(at.plates[index]).not.toBeNull();
    const plates = at.plates.filter((one): one is Rect => one !== null);
    const counted = at.morePlates?.count ?? 0;
    expect(counted).toBe(STATUSES.length - plates.length + 2 - at.counters.length);
    const parts = [
      ...at.stats,
      ...plates,
      ...at.counters,
      ...(at.morePlates ? [at.morePlates.rect] : []),
      ...(at.name.rect.width > 0 ? [at.name.rect] : []),
      at.bar!,
    ];
    expect(apart(parts)).toBe(true);
    for (const part of parts) {
      expect(inside(part, rect)).toBe(true);
      expect(part.width).toBeGreaterThanOrEqual(12);
    }
    expect(at.stats).toHaveLength("hero" in over ? 3 : 2);
  });

  it.each([
    [56, 64],
    [56, 67],
  ])("keeps a health bar to read, and counts everything it leaves out, at %i by %i", (width, height) => {
    const plates: TilePlate[] = [...STATUSES, { words: "must use", rank: 3 }, { words: "usable", rank: 3 }];
    const at = plan({ x: 0, y: 0, width, height }, { plates, counters: 1, attachments: 2 });
    expect(at.bar!.width).toBeGreaterThanOrEqual(28);
    const more = [at.moreAttached, at.morePlates].filter((one) => one !== null);
    expect(apart([...more.map((one) => one.rect), at.bar!])).toBe(true);
    const drawn = at.plates.filter((one) => one !== null).length + at.counters.length + at.thumbs.length;
    expect(more.reduce((sum, one) => sum + one.count, 0)).toBe(plates.length + 1 + 2 - drawn);
  });
});
