import { describe, expect, it } from "vitest";
import { dealtPileParts } from "./dealt-pile.js";
import type { Rect } from "./layout.js";
import { pictureTilePlan, tagPlace, tagRoomOf, tagSpot, type PictureTileInput } from "./picture-tile.js";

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

it("counts the form on a tile so low that its line would cross the face", () => {
  const plan = pictureTilePlan(heroTile(116, 80));
  expect(plan.form).toBeNull();
  expect(plan.morePlates?.count).toBe(1);
});

/** Every height a phone gives a hero, from a small one held upright with four players to a large one alone. */
it.each([
  [128, 140],
  [117, 105],
  [116, 119],
])("gives up nothing at %sx%s for a form line no room can be made for", (width, height) => {
  // A facedown card dealt to the hero, on the right of their picture.
  const pile = { x: 10 + width * 0.55, y: 300 + height * 0.4, width: width * 0.45, height: height * 0.5 };
  const input = heroTile(width, height, { form: "Hero · Aggression + Justice", keep: [pile] });
  const { form: _form, ...without } = input;
  const plan = pictureTilePlan(input);
  const bare = pictureTilePlan(without);
  expect(plan.form).toBeNull();
  expect(plan.labelled).toBe(bare.labelled);
  expect(plan.labelled).toBe(true);
});

it.each([98, 111, 117, 128])("a %s wide hero always writes its aspect or counts it", (width) => {
  for (let height = 60; height <= 170; height += 1) {
    const { form, morePlates, stats, name, bar } = pictureTilePlan(heroTile(width, height));
    if (!form) {
      expect(morePlates?.count, `${height}`).toBe(1);
      expect(height).toBeLessThan(92);
      continue;
    }
    expect(form.words, `${height}`).toContain("Aggression");
    for (const at of [...stats, name.rect, bar]) if (at) expect(meet(at, form.rect), `${height}`).toBe(false);
  }
});

it("says the aspects alone where they do not fit after the form", () => {
  const aspects = "Aggression + Justice + Leadership + Protection";
  const plan = pictureTilePlan(heroTile(128, 158, { form: `Hero · ${aspects}` }));
  expect(plan.form!.words).toBe(aspects);
});

it("keeps the sign of a usable ability on a tile with no room under the face, off the stats", () => {
  const plan = pictureTilePlan(
    heroTile(116, 105, {
      plates: [
        { words: "▶", rank: 4 },
        { words: "3 tucked", rank: 7 },
      ],
    }),
  );
  expect(plan.plates[0]).not.toBeNull();
  expect(plan.plates[1]).toBeNull();
  expect(plan.morePlates?.count).toBe(1);
  for (const at of [...plan.stats, plan.form!.rect]) expect(meet(at, plan.plates[0]!)).toBe(false);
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
  it.each([...SIZES.map((size) => [...size, 1] as const), [128, 140, 1], [116, 91, 0], [116, 80, 0]] as const)(
    "covers no stat, form, name or token at %sx%s (%i drawn)",
    (width, height, drawn) => {
      const token = { x: 10 + width - 24, y: 294, width: 30, height: 30 };
      const plan = pictureTilePlan(heroTile(width, height, { rings: 1, keep: [token] }));
      expect(plan.rings).toHaveLength(drawn);
      for (const ring of plan.rings)
        for (const at of [...plan.stats, plan.form?.rect, plan.name.rect, plan.bar, token])
          if (at) expect(meet(ring, at)).toBe(false);
    },
  );

  it("is drawn on a tile with room for it, and left to words on the lowest", () => {
    expect(pictureTilePlan(heroTile(128, 140, { rings: 1 })).rings).toHaveLength(1);
    const { rings } = pictureTilePlan(heroTile(128, 158, { rings: 2 }));
    expect(rings).toHaveLength(2);
    // The second is under the face, or in the strip at the right of it.
    expect(rings[1]!.y >= 300 + 158 * 0.41 || rings[1]!.x >= 10 + 128 * 0.65).toBe(true);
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
    [192, 167],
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

  /** "1–4 damage, may be defeated" on two lines, and the same without the defeat. */
  it.each([
    [111, 100],
    [116, 105],
    [116, 119],
    [128, 144],
    [128, 158],
  ])("covers no stat and no face with two lines at %sx%s", (width, height) => {
    const { rect, ...rest } = heroTile(width, height);
    const plan = pictureTilePlan({ rect, ...rest });
    const plate = { ...plan.name.rect, width: plan.name.rect.width * 0.8, height: plan.name.rect.height - 2 };
    const { spot } = tagPlace(tagRoomOf(rect, plan, [], plate), [
      { width: 92, height: 26 },
      { width: 78, height: 15 },
    ])!;
    expect(spot.y).toBeGreaterThanOrEqual(height * 0.41);
    for (const stat of plan.stats) expect(meet({ ...spot, x: spot.x + rect.x, y: spot.y + rect.y }, stat)).toBe(false);
  });

  it.each([
    [117, 105],
    [128, 120],
  ])("keeps to the strip under the face at %sx%s with a card dealt to the hero", (width, height) => {
    const { rect } = heroTile(width, height);
    const pile = dealtPileParts(rect, "card")!.rect;
    for (const crowd of [{}, { plates: [{ words: "STUNNED", short: "S", rank: 2 }], counters: 1 }]) {
      const plan = pictureTilePlan(heroTile(width, height, { keep: [pile], ...crowd }));
      for (const share of [0.6, 0.8]) {
        const plate = { ...plan.name.rect, width: plan.name.rect.width * share, height: plan.name.rect.height - 2 };
        const { spot } = tagPlace(tagRoomOf(rect, plan, [pile], plate), [
          { width: 100, height: 28 },
          { width: 66, height: 15 },
          { width: 14, height: 15 },
        ])!;
        expect(spot.y).toBeGreaterThanOrEqual(height * 0.41);
        const at = { ...spot, x: spot.x + rect.x, y: spot.y + rect.y };
        for (const other of [...plan.stats, pile]) expect(meet(at, other)).toBe(false);
      }
    }
  });

  it("takes the place of a long name on a tile with no form line, never of a stat", () => {
    const { plan, plate, at } = spotOn(128, 66, 0.8);
    expect(plan.form).toBeNull();
    expect(at.width).toBeGreaterThanOrEqual(plate.width);
    for (const stat of plan.stats) expect(meet(at, stat)).toBe(false);
  });
});

it("keeps the count of the rest at the right of the face, under the token and over the ability's sign", () => {
  const token = { x: 10 + 117 - 24, y: 294, width: 30, height: 30 };
  const { morePlates, plates } = pictureTilePlan({
    ...heroTile(117, 105, { rings: 1, keep: [token], form: "Alter-ego · Aggression", name: "Tony Stark" }),
    stats: [{ label: "REC", value: "3" }],
    plates: [
      { words: "▶", rank: 4 },
      { words: "Team-Up: hero form", rank: 9 },
    ],
  });
  expect(plates[0]).not.toBeNull();
  expect(morePlates!.rect.x).toBeGreaterThan(10 + 117 * 0.7);
  expect(meet(morePlates!.rect, token)).toBe(false);
});
