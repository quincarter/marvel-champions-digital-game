import { describe, expect, it } from "vitest";
import { rectsOverlap, type Rect } from "./layout.js";
import { pictureTilePlan } from "./picture-tile.js";
import { enemyTiles, restTiles, schemeTiles } from "./tile-rows.js";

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

  it.each([
    [92, 88],
    [116, 104],
  ])("never leaves a status out, on a hero with a dealt pile and three stats, at %i by %i", (width, height) => {
    const at = plan(
      { x: 0, y: 0, width, height },
      {
        stats: ["THW", "ATK", "DEF"].map((label) => ({ label, value: "2" })),
        hero: true,
        counters: 2,
        keep: [{ x: width - 24, y: -6, width: 30, height: 30 }],
      },
    );
    expect(at.plates[0]).not.toBeNull();
  });
});
