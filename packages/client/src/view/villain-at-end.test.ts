import { describe, expect, it } from "vitest";
import {
  besideOwner,
  cardsPlace,
  groupAtEnd,
  groupSpan,
  headingAtEnd,
  layGroup,
  type GroupLie,
  type GroupShape,
} from "./card-group.js";
import { CARD_ASPECT, rectsOverlap, type Rect } from "./layout.js";
import { looseEnemiesLayout } from "./loose-enemies.js";
import { rectHull } from "./rect-hull.js";
import { minionsLie, villainRow, type VillainPlace } from "./villain-row.js";

/** The villain's cards against the right end of their row, beside a villain who is that side of the table. */

const ZONES: readonly Rect[] = [
  { x: 404, y: 170, width: 640, height: 258 },
  { x: 330, y: 160, width: 400, height: 190 },
  { x: 540, y: 250, width: 2300, height: 430 },
];
const endOf = (rect: Rect): number => rect.x + rect.width;
const inside = (inner: Rect, outer: Rect): boolean => inner.x >= outer.x - 0.5 && endOf(inner) <= endOf(outer) + 0.5;

/** The row's blocks as they are drawn, the minions as their cards. */
function blocksIn(
  zone: Rect,
  [attached, otherVillains, environments, minions]: readonly [number, number, number, number],
  out: VillainPlace | null,
  atEnd: boolean,
) {
  const row = villainRow(
    { zone, attached, out, foldsForSchemes: true },
    { villain: null, hasVillain: false, otherVillains, minions, environments, atEnd },
  );
  const lie = minions > 0 ? minionsLie(row.layout.minionArea, minions, out === "enemies") : null;
  const area = cardsPlace(row.layout.minionArea);
  const fan = row.theirs ?? row.folded?.attached;
  return {
    attached: attached === 0 ? [] : fan ? [fan] : row.block!.cards,
    others: row.layout.others,
    environments: row.folded?.environments ?? row.layout.environments,
    minions: lie ? (atEnd ? groupAtEnd(lie, area) : lie).cards.map(({ shown }) => shown) : [],
  };
}

const ROWS = [
  [1, 0, 0, 0],
  [0, 3, 0, 0],
  [0, 0, 2, 0],
  [0, 0, 0, 1],
  [1, 3, 0, 2],
  [2, 0, 1, 4],
  [1, 5, 0, 3],
  [1, 1, 2, 1],
  [2, 0, 3, 6],
] as const;

describe.each(ZONES)("the villain's row of $width x $height at its right end", (zone) => {
  it.each(ROWS)("keeps every size and reading order: %i attached, %i others, %i environments, %i minions", (...row) => {
    for (const out of [null, "enemies", "attached", "schemes"] as const) {
      const [left, right] = [false, true].map((atEnd) => blocksIn(zone, row, out, atEnd)) as [
        ReturnType<typeof blocksIn>,
        ReturnType<typeof blocksIn>,
      ];
      const seen = (["attached", "others", "environments", "minions"] as const).filter((name) => right[name].length);
      for (const name of seen) {
        const [was, is] = [left[name], right[name]];
        const [from, to] = [was[0]!, is[0]!];
        is.forEach((rect, at) => {
          expect(inside(rect, zone), `${name} ${at}, ${out} out`).toBe(true);
          expect(rect.width).toBeCloseTo(was[at]!.width, 5);
          expect(rect.height).toBeCloseTo(was[at]!.height, 5);
          expect(rect.y).toBeCloseTo(was[at]!.y, 5);
          expect(rect.x - to.x).toBeCloseTo(was[at]!.x - from.x, 5);
        });
      }
      const all = seen.flatMap((name) => right[name].map((rect) => ({ name, rect })));
      for (const [at, one] of all.entries())
        for (const other of all.slice(at + 1))
          if (one.name !== other.name)
            expect(rectsOverlap(one.rect, other.rect), `${one.name}, ${other.name}`).toBe(false);
      // The first block of the row ends where the row does.
      const outermost = rectHull(right[seen[0]!]);
      if (out === null || row[3] === 0) expect(endOf(outermost)).toBeCloseTo(endOf(zone), 0);
      expect(Math.max(...all.map(({ rect }) => endOf(rect)))).toBeGreaterThan(endOf(zone) - zone.width * 0.12);
    }
  });
});

it("places them from his side inward: attached, other villains, environments, minions", () => {
  const { attached, others, environments, minions } = blocksIn(ZONES[2]!, [1, 3, 2, 2], null, true);
  const [first, ...rest] = [attached, others, environments, minions].map(rectHull);
  rest.reduce((outer, block) => {
    expect(endOf(block)).toBeLessThanOrEqual(outer.x);
    return block;
  }, first!);
});

it("changes nothing in a row that is only turned round, whose minions keep their end", () => {
  const input = {
    rect: ZONES[0]!,
    villain: null,
    hasVillain: false,
    otherVillains: 0,
    minions: 2,
    environments: 0,
    mirrored: true,
  };
  expect(looseEnemiesLayout(input)).toEqual(looseEnemiesLayout({ ...input, mirrored: false }));
});

describe("a group of cards at the right end of its place", () => {
  const area: Rect = { x: 100, y: 40, width: 900, height: 240 };
  const shape = (count: number, over: Partial<GroupShape> = {}): GroupShape => ({
    count,
    front: 0,
    aspect: CARD_ASPECT,
    numbered: true,
    readable: 96,
    opened: false,
    ...over,
  });

  it("moves whole cards, a stack and a fan as one, each part of a card alike", () => {
    for (const each of [shape(3), shape(4, { stacked: true, front: 2 }), shape(2, { opened: true })]) {
      const was = layGroup(area, each);
      const is = groupAtEnd(was, area);
      expect(groupSpan(is).right).toBeCloseTo(1000, 5);
      const dx = is.cards[0]!.rect.x - was.cards[0]!.rect.x;
      expect(dx).toBeGreaterThan(0);
      is.cards.forEach((card, at) => {
        for (const part of ["rect", "shown", "card"] as const)
          expect(card[part]).toEqual({ ...was.cards[at]![part], x: was.cards[at]![part].x + dx });
      });
    }
  });

  it("leaves a fan that scrolls where it was swiped to", () => {
    const narrow = { ...area, width: 300 };
    const lie = layGroup(narrow, shape(9, { numbered: false, opened: true, front: 4 }));
    expect(groupAtEnd(lie, narrow)).toBe(lie);
  });

  it("heads the cards, reaching past them only for words they are too narrow for", () => {
    const card = { x: 880, y: 40, width: 120, height: 170 };
    const lie: GroupLie = {
      mode: "whole",
      cards: [{ index: 0, rect: card, shown: card, card, look: "whole", front: true, angle: 0 }],
    };
    expect(headingAtEnd(area, lie, 90)).toEqual({ ...area, x: 880, width: 120 });
    expect(headingAtEnd(area, lie, 200)).toEqual({ ...area, x: 800, width: 200 });
    expect(headingAtEnd(area, lie, 5000)).toEqual(area);
  });

  it("gives a minion with its attachments out the right part, as wide as at the left", () => {
    const left = besideOwner(area, 2, 3);
    const right = besideOwner(area, 2, 3, true);
    expect(right.own).toEqual({ ...left.own, x: 1000 - left.own.width });
    expect(right.rest).toEqual({ ...left.rest, x: area.x });
    expect(rectsOverlap(right.own, right.rest!)).toBe(false);
  });
});
