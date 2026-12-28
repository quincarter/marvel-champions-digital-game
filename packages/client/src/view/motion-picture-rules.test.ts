import { describe, expect, it } from "vitest";
import type { LooseMotionPlan, MotionAct } from "./loose-motion.js";
import { fitsPictures, landsElsewhere, onlySent, placeAt, type PressMap } from "./motion-picture-rules.js";

const plan = (releaseAt: number, ...kinds: MotionAct["kind"][]) =>
  ({ releaseAt, acts: kinds.map((kind) => ({ kind })) }) as unknown as LooseMotionPlan;

const box = (x: number) => ({ x, y: 0, width: 100, height: 100 });
const table = (cards: [string, number][], focus: [string, number][] = []): PressMap => ({
  hitRects: new Map(cards.map(([id, x]) => [id, box(x)])),
  focusRects: new Map(focus.map(([key, x]) => [key, box(x)])),
  pileRects: new Map(),
});

describe("when a motion is drawn over pictures of the table", () => {
  it("is for cards that only move over a table that changes at the hit", () => {
    expect(fitsPictures(plan(820, "lunge", "burst", "defeat"))).toBe(true);
    expect(fitsPictures(plan(1960, "spend", "throw"))).toBe(true);
  });

  it("is for a motion that holds nothing back too, whose piles still wait for their cards", () => {
    expect(fitsPictures(plan(0, "spend", "throw"))).toBe(true);
  });

  it("is not for a motion that reaches into the table", () => {
    expect(fitsPictures(plan(820, "lunge", "form"))).toBe(false);
    expect(fitsPictures(plan(900, "travel"))).toBe(false);
  });
});

describe("a press on the picture of the table as it was", () => {
  const seen = table([["ally", 0]], [["basic:attack", 300]]);

  it("goes through where the table under it has the same thing", () => {
    const under = table([["ally", 0]], [["basic:attack", 300]]);
    expect(landsElsewhere(seen, under, 50, 50)).toBe(false);
    expect(landsElsewhere(seen, under, 350, 50)).toBe(false);
    expect(landsElsewhere(seen, under, 800, 50)).toBe(false);
  });

  it("goes no further where the table under it has something else, or something new", () => {
    const under = table([
      ["minion", 0],
      ["drawn", 800],
    ]);
    expect(landsElsewhere(seen, under, 50, 50)).toBe(true);
    expect(landsElsewhere(seen, under, 350, 50)).toBe(true);
    expect(landsElsewhere(seen, under, 850, 50)).toBe(true);
  });

  it("reads the smallest place under the point", () => {
    const both: PressMap = {
      focusRects: new Map([["row", { x: 0, y: 0, width: 500, height: 100 }]]),
      hitRects: new Map([["ally", box(0)]]),
      pileRects: new Map(),
    };
    expect(placeAt(both, 50, 50)).toBe("card:ally");
    expect(placeAt(both, 400, 50)).toBe("row");
  });
});

describe("onlySent", () => {
  const game = {};
  const before = { game, inFlight: false, error: null as string | null };

  it("is true for a command on its way and nothing else", () => {
    expect(onlySent(before, { ...before, inFlight: true })).toBe(true);
  });

  it("is false for a refused command coming back, so the table is drawn as it stands", () => {
    expect(onlySent({ ...before, inFlight: true }, before)).toBe(false);
  });

  it("is false when anything else differs, the flag does not rise, or nothing was heard before", () => {
    expect(onlySent(null, { ...before, inFlight: true })).toBe(false);
    expect(onlySent(before, { ...before, inFlight: true, game: {} })).toBe(false);
    expect(onlySent(before, { ...before, inFlight: true, error: "no" })).toBe(false);
    expect(onlySent(before, { ...before })).toBe(false);
    expect(onlySent({ ...before, inFlight: true }, { ...before, inFlight: true })).toBe(false);
  });
});
