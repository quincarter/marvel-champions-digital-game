import { expect, it } from "vitest";
import { isMiniCard, miniPlates, pictureTilePlan, tagRoomOf, USABLE_RANK } from "./picture-tile.js";

it("plans a sliver of a tile, with nowhere to say anything, without a place it does not have", () => {
  const plates = [1, 4, 6].map((rank) => ({ words: "Hazard", rank }));
  for (const width of [2, 8, 14, 20, 30])
    for (const height of [2, 10, 20, 34]) {
      const rect = { x: 0, y: 0, width, height };
      const plan = pictureTilePlan({
        rect,
        stats: [],
        bar: false,
        hero: false,
        counters: 1,
        attachments: 0,
        plates,
        name: "Arc Reactor",
      });
      if (plan.morePlates) expect(plan.morePlates.rect).toBeTruthy();
    }
});

it("starts a low ally's health past its numbers, so neither lies over the other", () => {
  const plan = pictureTilePlan({
    rect: { x: 40, y: 500, width: 62, height: 30 },
    stats: [
      { label: "THW", value: "1" },
      { label: "ATK", value: "1" },
    ],
    bar: true,
    hero: false,
    counters: 0,
    attachments: 0,
    plates: [],
    name: "Black Cat",
  });
  const right = Math.max(...plan.stats.map((at) => at.x + at.width));
  expect(plan.stats.some((at) => at.y + at.height > plan.bar!.y)).toBe(true);
  expect(plan.bar!.x).toBeGreaterThanOrEqual(right);
  expect(plan.bar!.width).toBeGreaterThanOrEqual(18);
});

it("keeps the smallest minion's health clear of its numbers and of the count of the rest", () => {
  const overlap = (a: { x: number; y: number; width: number; height: number }, b: typeof a): boolean =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  for (const [width, height] of [
    [34, 42],
    [37, 42],
    [50, 42],
    [48, 28],
    [34, 26],
  ] as const) {
    const plan = pictureTilePlan({
      rect: { x: 0, y: 0, width, height },
      stats: [
        { label: "ATK", value: "3" },
        { label: "SCH", value: "2" },
      ],
      bar: true,
      hero: false,
      counters: 0,
      attachments: 0,
      plates: [{ words: "Toughness", rank: 5 }],
      name: "Sandman",
    });
    expect(plan.bar!.width, `${width}`).toBeGreaterThanOrEqual(18);
    for (const at of [...plan.stats, ...(plan.morePlates ? [plan.morePlates.rect] : [])])
      expect(overlap(at, plan.bar!), `${width}`).toBe(false);
  }
});

it("says on a card too small for its name only what must be known, and that it can be used where that fits", () => {
  const at = (width: number, height: number) => ({ x: 0, y: 0, width, height });
  expect([at(28, 19), at(57, 60), at(39, 120), at(90, 33)].every(isMiniCard)).toBe(true);
  // One alone in a tall narrow place has no group to say its name for it.
  expect([at(55, 147), at(57, 108), at(58, 34)].some(isMiniCard)).toBe(false);
  const plates = [
    { words: "S", rank: 2 },
    { words: "\u25b6", rank: USABLE_RANK },
    { words: "Restricted", rank: 5 },
  ];
  expect(miniPlates(plates, at(50, 50)).map(({ rank }) => rank)).toEqual([2, USABLE_RANK]);
  expect(miniPlates(plates, at(16, 14)).map(({ rank }) => rank)).toEqual([2]);
});

it("never counts a tile as saying everything when a plate has no place on it", () => {
  const input = {
    rect: { x: 0, y: 0, width: 42, height: 56 },
    stats: [
      { label: "ATK", value: "1" },
      { label: "SCH", value: "1" },
    ],
    bar: true,
    hero: false,
    counters: 0,
    attachments: 0,
    plates: [{ words: "vs Captain Marvel", rank: 3 }],
    name: "Drone",
  };
  const plan = pictureTilePlan(input);
  expect(plan.plates).toEqual([null]);
  expect(tagRoomOf(input.rect, plan).saysAll).toBe(false);
});

it("never counts a tile as saying everything when a counter was left out", () => {
  const rect = { x: 0, y: 0, width: 45, height: 46 };
  const plan = pictureTilePlan({
    rect,
    stats: [
      { label: "ATK", value: "1" },
      { label: "SCH", value: "1" },
    ],
    bar: true,
    hero: false,
    counters: 1,
    attachments: 0,
    plates: [],
    name: "Drone",
  });
  expect(plan.counters).toEqual([]);
  expect(tagRoomOf(rect, plan).saysAll).toBe(false);
});
