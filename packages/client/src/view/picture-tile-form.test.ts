import { describe, expect, it } from "vitest";
import { dealtPileParts } from "./dealt-pile.js";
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
const SIZES = [
  [117, 105],
  [128, 158],
  [98, 130],
  [192, 167],
] as const;

describe.each(SIZES)("a hero's form and aspect on a %sx%s tile", (width, height) => {
  it("stand on the name, under the face, and leave the stats their words", () => {
    const input = heroTile(width, height);
    const plan = pictureTilePlan(input);
    expect(plan.form!.rect.y + plan.form!.rect.height).toBe(plan.name.rect.y);
    expect(plan.form!.rect.y).toBeGreaterThanOrEqual(input.rect.y + height * 0.42);
    expect(plan.labelled).toBe(true);
    for (const stat of plan.stats) expect(meet(stat, plan.form!.rect)).toBe(false);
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
    const own = { ...plan.form!.rect, x: plan.form!.rect.x - input.rect.x, y: plan.form!.rect.y - input.rect.y };
    if (tag) expect(meet(tag, own)).toBe(false);
    const over = [...plan.plates, ...plan.thumbs, ...plan.counters, plan.moreAttached?.rect, plan.morePlates?.rect];
    for (const at of over) if (at) expect(meet(at, plan.form!.rect)).toBe(false);
  });
});

it("puts a hero's lesser notes at the foot of the picture, not over the face", () => {
  const input = heroTile(128, 158, { plates: [{ words: "Retaliate 1", rank: 5 }] });
  const [note] = pictureTilePlan(input).plates;
  expect(note!.y).toBeGreaterThan(input.rect.y + 158 / 2);
});

it("counts a hero's lesser note that has no place under the face", () => {
  const input = heroTile(128, 158, { rings: 1, plates: [{ words: "Team-Up: hero form", rank: 5 }] });
  const plan = pictureTilePlan(input);
  expect(plan.rings).toHaveLength(1);
  expect(plan.plates).toEqual([null]);
  expect(plan.morePlates?.count).toBe(1);
});

it("leaves the form out of a tile so low that its line would cross the face", () => {
  const plan = pictureTilePlan(heroTile(116, 80));
  expect(plan.form).toBeNull();
  expect(plan.morePlates).toBeNull();
});

/** An iPhone SE's tile with one player, and with two to four. */
it.each([
  [117, 105],
  [116, 91],
])("a %sx%s hero says its form beside a dealt pile", (width, height) => {
  const { rect } = heroTile(width, height);
  const pile = dealtPileParts(rect, "card")!.rect;
  const plan = pictureTilePlan(heroTile(width, height, { keep: [pile] }));
  expect(plan.form!.words).toBe("Aggression");
  expect(meet(plan.form!.rect, pile)).toBe(false);
});

describe("a Team-Up picture on a hero's tile", () => {
  it.each([...SIZES, [128, 140], [116, 91], [116, 80]] as const)(
    "covers no stat, form, name or token at %sx%s",
    (width, height) => {
      const token = { x: 10 + width - 24, y: 294, width: 30, height: 30 };
      const plan = pictureTilePlan(heroTile(width, height, { rings: 1, keep: [token] }));
      for (const ring of plan.rings)
        for (const at of [...plan.stats, plan.form?.rect, plan.name.rect, plan.bar, token])
          if (at) expect(meet(ring, at)).toBe(false);
    },
  );

  it("is drawn on a tile with room for it, and left to words on the lowest", () => {
    expect(pictureTilePlan(heroTile(128, 140, { rings: 1 })).rings).toHaveLength(1);
    expect(pictureTilePlan(heroTile(128, 158, { rings: 2 })).rings).toHaveLength(2);
    expect(pictureTilePlan(heroTile(116, 58, { rings: 1 })).rings).toHaveLength(0);
  });
});

describe("what an answer does, written on a hero's tile", () => {
  /** A name's plate as it is drawn, `share` of the line it stands on. */
  const spotOn = (width: number, height: number, share: number) => {
    const { rect, ...rest } = heroTile(width, height);
    const plan = pictureTilePlan({ rect, ...rest });
    const plate = { ...plan.name.rect, width: plan.name.rect.width * share, height: plan.name.rect.height - 2 };
    const spot = tagSpot(tagRoomOf(rect, plan, [], plate), 60, 16)!;
    return { plan, plate, at: { ...spot, x: spot.x + rect.x, y: spot.y + rect.y } };
  };

  it.each([
    [128, 140],
    [128, 66],
  ])("stands beside a short name at %sx%s, over no number or word", (width, height) => {
    const { plan, plate, at } = spotOn(width, height, 0.48);
    for (const other of [...plan.stats, plan.form?.rect, plate, plan.bar])
      if (other) expect(meet(at, other)).toBe(false);
  });

  it("takes the place of the form beside a long name, the whole of it", () => {
    const { plan, plate, at } = spotOn(128, 140, 0.8);
    expect(at.x).toBe(plan.form!.rect.x);
    expect(at.width).toBeGreaterThanOrEqual(plan.form!.rect.width);
    for (const other of [...plan.stats, plate]) expect(meet(at, other)).toBe(false);
  });

  it("takes the place of a long name on a tile with no form line, never of a stat", () => {
    const { plan, plate, at } = spotOn(128, 66, 0.8);
    expect(plan.form).toBeNull();
    expect(at.width).toBeGreaterThanOrEqual(plate.width);
    for (const stat of plan.stats) expect(meet(at, stat)).toBe(false);
  });
});
