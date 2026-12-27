import { describe, expect, test } from "vitest";
import { dealtPileParts } from "./dealt-pile.js";
import { heroTagColour, HERO_HUES } from "./hero-hues.js";
import type { Rect } from "./layout.js";
import { contrastRatio } from "./aspect-stamp.js";
import {
  looseTeamTags,
  pictureTagParts,
  stackedTeamTags,
  tagWords,
  tallTagParts,
  wideTagParts,
  type TagNeeds,
  type TagParts,
} from "./loose-team.js";

const inside = (inner: Rect, outer: Rect): boolean =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;
const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** The drawn parts, by name; the shade, the touch rects and the pile's anchor are not drawn. */
function drawn(parts: TagParts): [string, Rect][] {
  const { actHit: _actHit, usableHit: _usableHit, pile, rings, glyphs: _glyphs, shade: _shade, ...rest } = parts;
  const own = Object.entries(rest).filter(
    (entry): entry is [string, Rect] => typeof entry[1] === "object" && entry[1] !== null,
  );
  const stack = pile ? dealtPileParts(pile, "card")! : null;
  return [
    ...own,
    ...rings.map((ring, index): [string, Rect] => [`ring ${index}`, ring]),
    ...(stack ? [["pile", stack.rect] as [string, Rect]] : []),
  ];
}

const everything: TagNeeds = {
  view: true,
  act: true,
  usable: true,
  minions: true,
  statuses: true,
  thumb: true,
  turn: true,
  rings: 2,
  dealt: true,
  glyph: { width: 40, height: 22, view: true, act: true },
  firstPlayer: true,
};
const nothing: TagNeeds = {
  view: true,
  act: false,
  usable: false,
  minions: false,
  statuses: false,
  thumb: false,
  turn: false,
  rings: 0,
  dealt: false,
  glyph: null,
  firstPlayer: false,
};
const cases: TagNeeds[] = [
  everything,
  nothing,
  { ...nothing, act: true, minions: true, dealt: true },
  { ...everything, act: false, firstPlayer: false },
  { ...everything, usable: false, rings: 0 },
  { ...everything, usable: false, turn: false, glyph: null },
];

// Width and height of the team zone, and how many teammates share it.
const zones: [number, number, number][] = [
  [82, 322, 1],
  [222, 322, 3],
  [152, 270, 2],
  [222, 260, 3],
  [740, 56, 1],
  [740, 56, 3],
  [330, 56, 3],
  [150, 56, 3],
  [86, 88, 1],
  [82, 88, 1],
  [82, 64, 1],
  [156, 88, 2],
  [226, 88, 3],
  [222, 200, 3],
  [206, 257, 3],
  [152, 257, 2],
];

/** A side column's zone on a small tablet, a laptop and a wide desktop, and one too low for a picture. */
const stackedZones: [number, number, number][] = [
  [145, 290, 1],
  [145, 290, 3],
  [214, 320, 2],
  [258, 360, 3],
  [420, 520, 3],
  [258, 180, 3],
];

describe("loose team tags", () => {
  const kinds = [
    ...zones.map((zone) => [...zone, "side by side"] as const),
    ...stackedZones.map((zone) => [...zone, "stacked"] as const),
  ];
  test.each(kinds)("%ix%i with %i teammates keeps tags and their parts apart, %s", (width, height, count, kind) => {
    const zone = { x: 10, y: 20, width, height };
    const stacked = kind === "stacked";
    const { orientation, tags } = stacked
      ? { orientation: "wide" as const, tags: stackedTeamTags(zone, count) }
      : looseTeamTags(zone, count);
    const partsOf = stacked ? pictureTagParts : orientation === "tall" ? tallTagParts : wideTagParts;
    expect(tags).toHaveLength(count);
    tags.forEach((tag, index) => {
      expect(inside(tag, zone)).toBe(true);
      tags.slice(index + 1).forEach((other) => expect(overlaps(tag, other)).toBe(false));
    });
    const tag = tags[0]!;
    for (const needs of cases) {
      const parts = partsOf(tag, needs);
      const rects = drawn(parts);
      const onPortrait = (rect: Rect): boolean => inside(rect, parts.portrait);
      for (const [key, rect] of rects) {
        expect(inside(rect, tag), `${key} leaves the tag`).toBe(true);
        expect(rect.width, `${key} width`).toBeGreaterThan(0);
        expect(rect.height, `${key} height`).toBeGreaterThan(0);
        for (const [other, at] of rects) {
          // Marks may lie on the portrait, never on each other.
          if (other === key || (key === "portrait" && onPortrait(at)) || (other === "portrait" && onPortrait(rect)))
            continue;
          expect(overlaps(rect, at), `${key} over ${other}`).toBe(false);
        }
      }
      expect(parts.hp.width, "hit points").toBeGreaterThanOrEqual(width < 50 * count ? 24 : 36);
      // Act and a usable card have no other way onto the table, so neither is ever dropped.
      expect(parts.act === null).toBe(!needs.act);
      expect(parts.usable === null).toBe(!needs.usable);
      // Rings each have a place to be pressed, or one mark stands for them.
      expect(parts.ringMark ? 0 : needs.rings).toBe(parts.rings.length);
      expect(parts.ringMark !== null || parts.rings.length > 0).toBe(needs.rings > 0);
      // A name, on every tag wide enough to hold one.
      if (tag.width >= 60) expect(parts.name, "name").not.toBeNull();
      for (const [control, hit] of [
        [parts.act, parts.actHit],
        [parts.usable, parts.usableHit],
      ] as const) {
        if (!control) continue;
        expect(inside(control, hit!)).toBe(true);
        expect(hit!.height).toBeGreaterThanOrEqual(24);
      }
      if (parts.actHit && parts.usableHit) expect(overlaps(parts.actHit, parts.usableHit)).toBe(false);
      if (parts.view && parts.actHit) expect(overlaps(parts.view, parts.actHit)).toBe(false);

      // Every fact is drawn in its own place, or written on a line wide enough to read, or counted in a mark.
      const words = tagWords(parts, {
        turn: needs.turn ? "turn" : null,
        hand: "hand",
        minions: needs.minions ? "minions" : null,
        statuses: needs.statuses ? ["stunned"] : [],
        dealt: needs.dealt ? "dealt" : null,
        rest: ["Power Stone"],
      });
      const line = parts.info ?? (orientation === "tall" ? parts.name : null);
      if (line) expect(orientation === "tall" ? line.height : line.width, "line").toBeGreaterThanOrEqual(20);
      else {
        expect(words.filter((word) => word !== "Power Stone" && !(word === "turn" && parts.turnOnHand))).toEqual([]);
        expect(parts.more, "what is on the hero").not.toBeNull();
      }
    }
  });

  test("a stacked tile is as wide as its zone, shows the picture over most of it and writes on a dark ground", () => {
    for (const tag of stackedTeamTags({ x: 10, y: 20, width: 258, height: 360 }, 3)) {
      expect(tag.width).toBe(258);
      const { portrait, shade, name, hp, info } = pictureTagParts(tag, nothing);
      expect(portrait.width * portrait.height).toBeGreaterThan(tag.width * tag.height * 0.9);
      for (const words of [name!, hp, info!]) expect(inside(words, shade!)).toBe(true);
    }
  });

  // A tablet held sideways: the tags must still picture what is on the hero, not only write it on one short line.
  test("a 257 high zone places the hand, dealt cards and attachment picture", () => {
    for (const [width, count] of [
      [206, 3],
      [152, 2],
    ] as const) {
      const { orientation, tags } = looseTeamTags({ x: 0, y: 0, width, height: 257 }, count);
      expect(orientation).toBe("tall");
      const parts = tallTagParts(tags[0]!, { ...everything, usable: false, rings: 0, glyph: null });
      expect(parts.hand).not.toBeNull();
      expect(parts.thumb).not.toBeNull();
      expect(parts.dealt ?? parts.pile).not.toBeNull();
    }
  });

  test("the first player band is kept only on the tag that holds the token", () => {
    const tag = { x: 0, y: 0, width: 62, height: 322 };
    const held = tallTagParts(tag, everything).portrait;
    expect(held.y - tallTagParts(tag, { ...everything, firstPlayer: false }).portrait.y).toBeGreaterThanOrEqual(20);
  });

  test("every hero colour carries light lettering", () => {
    for (const name of Object.keys(HERO_HUES))
      expect(contrastRatio(heroTagColour(name)!, 0xf4efe4), name).toBeGreaterThanOrEqual(4.5);
  });

  test.each([
    [100, 252, 3],
    [100, 150, 3],
    [100, 150, 2],
  ])("stack in a column too narrow to stand side by side: %i by %i, %i heroes", (width, height, count) => {
    const { orientation, tags } = looseTeamTags({ x: 0, y: 0, width, height }, count);
    expect(orientation).toBe("wide");
    tags.forEach((tag, index) => {
      expect(tag.width).toBe(width);
      expect(tag.height).toBeGreaterThanOrEqual(48);
      if (index > 0) expect(tag.y).toBeGreaterThanOrEqual(tags[index - 1]!.y + tags[index - 1]!.height);
    });
    expect(tags.at(-1)!.y + tags.at(-1)!.height).toBeLessThanOrEqual(height);
  });
});
