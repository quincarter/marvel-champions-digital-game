import { expect, test } from "vitest";
import { miniPlates, pictureTilePlan, plateWidth, type PictureTileInput, type TilePlate } from "./picture-tile.js";

const villain = (width: number, height: number, plates: readonly TilePlate[]): PictureTileInput => ({
  rect: { x: 6, y: 120, width, height },
  stats: [
    { label: "SCH", value: "2" },
    { label: "ATK", value: "3" },
  ],
  bar: true,
  hero: false,
  counters: 0,
  attachments: 1,
  plates,
  name: "Proxima Midnight",
});

test("a spare plate takes only room nothing else wants, and changes nothing else about a tile", () => {
  const said: TilePlate[] = [
    { words: "STUNNED", short: "S", rank: 2 },
    { words: "TOUGH", short: "T", rank: 2 },
    { words: "ORDER 2", rank: 3 },
  ];
  const stage: TilePlate = { words: "Stage I", rank: 3, spare: true };
  let left = 0;
  let shown = 0;
  for (const width of [70, 85, 110, 140, 200])
    for (const height of [60, 84, 110, 150]) {
      const without = pictureTilePlan(villain(width, height, said));
      const plan = pictureTilePlan(villain(width, height, [said[0]!, stage, ...said.slice(1)]));
      const at = plan.plates[1];
      const rest = plan.plates.filter((_at, index) => index !== 1);
      expect({ ...plan, plates: rest }, `${width}x${height}`).toEqual(without);
      if (!at) {
        left += 1;
        continue;
      }
      shown += 1;
      expect(without.saysAll && !without.shortened, `${width}x${height}: all else is said in full`).toBe(true);
      const others = [...without.stats, ...without.thumbs, ...without.plates, without.name.rect, without.bar];
      for (const other of [...others, without.morePlates?.rect, without.moreAttached?.rect])
        if (other)
          expect(
            at.x < other.x + other.width &&
              other.x < at.x + at.width &&
              at.y < other.y + other.height &&
              other.y < at.y + at.height,
            `${width}x${height}`,
          ).toBe(false);
    }
  expect(left).toBeGreaterThan(0);
  expect(shown).toBeGreaterThan(0);
  expect(miniPlates([stage], { x: 0, y: 0, width: 30, height: 30 })).toEqual([]);
});

/** Tiles as the tables draw them, from an iPhone SE's to a desktop's, with the height the enemies' rows leave them. */
const REAL: readonly (readonly [number, number])[] = [
  [80, 51],
  [88, 76],
  [88, 88],
  [110, 62],
  [112, 136],
  [130, 120],
  [176, 150],
];

test("the stage gives way to a counted card and to anything cut short, on every real tile", () => {
  const stage: TilePlate = { words: "Side A", rank: 3, spare: true };
  const shows = (width: number, height: number, attachments: number, plates: readonly TilePlate[]) => {
    const plan = pictureTilePlan({ ...villain(width, height, [stage, ...plates]), attachments, name: "Piledriver" });
    const whole = plan.saysAll && plan.labelled && !plan.shortened && plan.moreAttached === null;
    if (plan.plates[0]) expect(whole, `${width}x${height}, ${attachments} attached`).toBe(true);
    return plan.plates[0] !== null;
  };
  const statuses: TilePlate[] = [
    { words: "STUNNED", short: "S", rank: 2 },
    { words: "TOUGH", short: "T", rank: 2 },
  ];
  for (const [width, height] of REAL) {
    for (const attachments of [0, 1, 3])
      for (const plates of [[], statuses, [...statuses, { words: "Retaliate 1", rank: 5 }]])
        shows(width, height, attachments, plates);
    // "R1" is short for a keyword already, however much room is left.
    expect(shows(width, height, 0, [{ words: "R1", rank: 5, abridged: true }])).toBe(false);
  }
  expect(shows(88, 88, 0, [])).toBe(true);
  expect(shows(176, 150, 1, statuses)).toBe(true);
});

test("a plate in capitals is given more room than the same words without", () => {
  expect(plateWidth("CAMPAIGN")).toBeGreaterThan(plateWidth("Campaign"));
});
