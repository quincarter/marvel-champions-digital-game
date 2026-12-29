import { describe, expect, it } from "vitest";
import type { Rect } from "./layout.js";
import { captiveTilePlan } from "./captive-tile.js";

/** Rank order, as the tile gives them: the PROTECT mark, a status, then that he is held. */
const PLATES = [
  { words: "PROTECT", rank: 1 },
  { words: "STUNNED", short: "S", rank: 2 },
  { words: "Held captive", short: "Captive", rank: 3 },
];
const inside = (at: Rect, box: Rect): boolean =>
  at.x >= box.x && at.y >= box.y && at.x + at.width <= box.x + box.width && at.y + at.height <= box.y + box.height;
const clear = (a: Rect, b: Rect): boolean =>
  a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;

describe("a captive's tile", () => {
  // The lowest rows: an upright small phone with two heroes, and phones held sideways.
  it.each([
    [56, 50],
    [56, 58],
    [56, 74],
    [72, 88],
    [96, 122],
  ])("keeps the name and health clear and whole at %ix%i", (width, height) => {
    const rect = { x: 10, y: 20, width, height };
    for (const attachments of [0, 1, 3]) {
      const plan = captiveTilePlan({ rect, bar: true, name: "Odin", plates: PLATES, attachments });
      const [name, bar] = [plan.name.rect, plan.bar!];
      expect(name.width).toBe(width - 8);
      expect(bar.width).toBe(width - 8);
      const laid = [...plan.plates, plan.moreAttached?.rect, plan.morePlates?.rect, ...plan.thumbs].filter(
        (at) => !!at,
      );
      for (const at of laid) {
        expect(inside(at, rect)).toBe(true);
        for (const other of [name, bar]) expect(clear(at, other)).toBe(true);
        for (const other of laid) expect(at === other || clear(at, other)).toBe(true);
      }
      // What must be acted on is said, and everything else is at least counted where a second row fits.
      expect(plan.plates[0]).not.toBeNull();
      if (attachments > 0) expect(plan.thumbs.length > 0 || plan.moreAttached !== null || height < 60).toBe(true);
    }
  });

  it("keeps only the most pressing plate on a tile with one row", () => {
    const plan = captiveTilePlan({
      rect: { x: 0, y: 0, width: 56, height: 50 },
      bar: true,
      name: "Odin",
      plates: PLATES,
      attachments: 0,
    });
    expect(plan.plates.map((at) => at !== null)).toEqual([true, false, false]);
    expect(plan.plates[0]!.width).toBe(48);
  });

  it("says every plate and pictures the attached cards where there is room", () => {
    const plan = captiveTilePlan({
      rect: { x: 0, y: 0, width: 96, height: 140 },
      bar: true,
      name: "Odin",
      plates: PLATES,
      attachments: 2,
    });
    expect(plan.plates.every((at) => at !== null)).toBe(true);
    expect(plan.thumbs).toHaveLength(2);
    expect(plan.moreAttached).toBeNull();
    expect(plan.morePlates).toBeNull();
  });
});
