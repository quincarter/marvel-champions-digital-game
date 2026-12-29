import { describe, expect, it } from "vitest";
import type { Rect } from "./layout.js";
import { pictureTilePlan, tagRoomOf, tagSpot, type PictureTileInput } from "./picture-tile.js";

const heroStats = ["THW", "ATK", "DEF"].map((label) => ({ label, value: "2" }));

const heroTile = (width: number, height: number, extra: Partial<PictureTileInput> = {}): PictureTileInput => ({
  rect: { x: 10, y: 300, width, height },
  stats: heroStats,
  bar: true,
  hero: true,
  form: "Hero · Aggression",
  counters: 0,
  attachments: 0,
  plates: [],
  name: "Iron Man",
  ...extra,
});

const meet = (a: Rect, b: Rect) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** The hero's tile on an iPhone SE, a Pixel, a phone held sideways and an upright tablet. */
describe.each([
  [117, 105],
  [128, 158],
  [98, 130],
  [192, 167],
])("a hero's form and aspect on a %sx%s tile", (width, height) => {
  it("stand on the name, under the face, and leave the stats their words", () => {
    const input = heroTile(width, height);
    const plan = pictureTilePlan(input);
    expect(plan.form!.y + plan.form!.height).toBe(plan.name.rect.y);
    expect(plan.form!.y).toBeGreaterThanOrEqual(input.rect.y + height * 0.42);
    expect(plan.labelled).toBe(true);
    for (const stat of plan.stats) expect(meet(stat, plan.form!)).toBe(false);
  });

  it("are covered by no status, attached card, note or tag", () => {
    const input = heroTile(width, height, {
      attachments: 1,
      counters: 1,
      plates: [
        { words: "STUNNED", short: "S", rank: 2 },
        { words: "Retaliate 1", rank: 5 },
      ],
    });
    const plan = pictureTilePlan(input);
    const tag = tagSpot(tagRoomOf(input.rect, plan), 40, 14);
    const own = { ...plan.form!, x: plan.form!.x - input.rect.x, y: plan.form!.y - input.rect.y };
    if (tag) expect(meet(tag, own)).toBe(false);
    const over = [...plan.plates, ...plan.thumbs, ...plan.counters, plan.moreAttached?.rect, plan.morePlates?.rect];
    for (const at of over) if (at) expect(meet(at, plan.form!)).toBe(false);
  });
});

it("puts a hero's lesser notes at the foot of the picture, not over the face", () => {
  const input = heroTile(128, 158, { plates: [{ words: "Retaliate 1", rank: 5 }] });
  const [note] = pictureTilePlan(input).plates;
  expect(note!.y).toBeGreaterThan(input.rect.y + 158 / 2);
});

it("leaves the form out of a tile so low that its line would cross the face", () => {
  const plan = pictureTilePlan(heroTile(116, 80));
  expect(plan.form).toBeNull();
  expect(plan.morePlates).toBeNull();
});
