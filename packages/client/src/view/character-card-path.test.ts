import { describe, expect, it } from "vitest";
import type { CardSpot } from "./character-card.js";
import { cardPath, pathMs, placeAt, restingPlace } from "./character-card-path.js";

const rect = (x: number, height = 200) => ({ x, y: 100, width: 140, height });
/** The hero's side ends at x 300: a tucked card shows 28 past it, and is clear of it at 306. */
const shown: CardSpot = { mode: "shown", rest: rect(20, 280), out: rect(20, 280), edge: null, beyond: null };
const tucked: CardSpot = { mode: "tucked", rest: rect(188), out: rect(306), edge: rect(300), beyond: [] };
const unseen: CardSpot = { ...tucked, mode: "unseen", rest: rect(160), edge: null };

const way = (from: CardSpot | null, to: CardSpot | null) =>
  cardPath(from && restingPlace(from), to && restingPlace(to), [to, from])!;
const samples = (path: ReturnType<typeof way>) =>
  Array.from({ length: 101 }, (_, i) => placeAt(path, (pathMs(path) * i) / 100));

describe("the way a character's own card goes", () => {
  it.each([
    ["tucked away", shown, tucked],
    ["shown again", tucked, shown],
  ])("%s, it changes between on and under its side only where it is clear of it", (_why, from, to) => {
    const path = way(from, to);
    const all = samples(path);
    expect(all[0]).toMatchObject(restingPlace(from));
    expect(all[100]).toMatchObject(restingPlace(to));
    const turn = all.findIndex((place) => place.under !== all[0]!.under);
    expect(all.filter((place, i) => i > 0 && place.under !== all[i - 1]!.under)).toHaveLength(1);
    // Within a step of the place where nothing of it lies over the side.
    expect(Math.abs(all[turn]!.x - (tucked.out.x + tucked.out.width / 2))).toBeLessThan(4);
    expect(all.every((place) => place.alpha === 1)).toBe(true);
  });

  it("fades out where it lies when hidden, and in where it will lie", () => {
    for (const spot of [shown, tucked]) {
      const { x, y, height, under } = restingPlace(spot);
      const [out, back] = [samples(way(spot, null)), samples(way(null, spot))];
      expect([out[0]!.alpha, out[100]!.alpha, back[0]!.alpha, back[100]!.alpha]).toEqual([1, 0, 0, 1]);
      for (const place of [...out, ...back]) expect(place).toMatchObject({ x, y, height, under });
    }
  });

  it("stays under its side where it has no room to be shown, as on a phone", () => {
    expect(samples(way(unseen, tucked)).every((place) => place.under && place.x <= 258)).toBe(true);
  });

  it("does not come out again when turned back before it has gone under", () => {
    const path = way(shown, tucked);
    const now = placeAt(path, 150);
    const back = cardPath(now, restingPlace(shown), [shown, tucked])!;
    expect(back.out).toBeNull();
    expect(placeAt(back, 0)).toMatchObject({ x: now.x, y: now.y });
  });
});
