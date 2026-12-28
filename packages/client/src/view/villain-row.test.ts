import { describe, expect, it } from "vitest";
import type { Rect } from "./layout.js";
import { looseEnemiesLayout } from "./loose-enemies.js";
import { attachedBlock, minionsLie } from "./villain-row.js";

const inside = (inner: Rect, outer: Rect): boolean =>
  inner.x >= outer.x - 0.5 &&
  inner.y >= outer.y - 0.5 &&
  inner.x + inner.width <= outer.x + outer.width + 0.5 &&
  inner.y + inner.height <= outer.y + outer.height + 0.5;
const overlap = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width - 0.5 && b.x < a.x + a.width - 0.5 && a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5;

/** Wide, smaller, narrow and tall, short. */
const RECTS: readonly Rect[] = [
  { x: 640, y: 68, width: 620, height: 300 },
  { x: 500, y: 60, width: 420, height: 270 },
  { x: 20, y: 300, width: 420, height: 420 },
  { x: 600, y: 60, width: 560, height: 150 },
];
describe("attachedBlock", () => {
  /** The villain's rows of a layout with two sides: a small tablet beside a docked panel, a laptop, a desktop, upright. */
  const ZONES: readonly Rect[] = [
    { x: 300, y: 160, width: 241, height: 214 },
    { x: 380, y: 180, width: 612, height: 190 },
    { x: 440, y: 190, width: 760, height: 255 },
    { x: 400, y: 380, width: 378, height: 420 },
  ];
  const around = (rect: Rect, minions: number, environments = 0, otherVillains = 0) => ({
    rect,
    otherVillains,
    minions,
    environments,
  });
  const laid = (others: ReturnType<typeof around>, rect = others.rect) =>
    looseEnemiesLayout({ ...others, rect, villain: null, hasVillain: false });
  const lying = (others: ReturnType<typeof around>, rect = others.rect) =>
    minionsLie(laid(others, rect).minionArea, others.minions, false);

  it("shows every card attached to a villain with his own side, apart from the villains, minions and environments", () => {
    for (const rect of [...RECTS, ...ZONES])
      for (const count of [1, 2, 4, 6])
        for (const [minions, environments, otherVillains] of [
          [0, 0, 0],
          [4, 1, 0],
          [2, 0, 3],
        ] as const) {
          const what = JSON.stringify({ rect, count, minions, environments, otherVillains });
          const others = around(rect, minions, environments, otherVillains);
          const { caption, cards, rest } = attachedBlock(count, others)!;
          expect(cards).toHaveLength(count);
          for (const [index, card] of cards.entries()) {
            expect(inside(card, rect), what).toBe(true);
            expect(overlap(card, caption), what).toBe(false);
            // Enough of each is left uncovered to be read as a card and pressed.
            const next = cards[index + 1];
            if (next) expect(next.x - card.x, what).toBeGreaterThanOrEqual(24);
          }
          const layout = laid(others, rest);
          const room = minions > 0 ? [layout.minionArea] : [];
          for (const one of [...room, ...layout.environments, ...layout.others]) {
            expect(inside(one, rect), what).toBe(true);
            for (const card of cards) expect(overlap(one, card), what).toBe(false);
          }
        }
  });

  it("lies one way all the while its row is on its way to another width", () => {
    const [from, to] = [760, 520];
    const settled = { x: 440, y: 190, width: to, height: 255 };
    let last = Infinity;
    for (let width = from; width >= to; width -= 20) {
      const { cards } = attachedBlock(1, around(settled, 4), { ...settled, width })!;
      expect(cards[0]!.width).toBeLessThanOrEqual(last);
      last = cards[0]!.width;
    }
    expect(last).toBe(attachedBlock(1, around(settled, 4))!.cards[0]!.width);
  });

  it("keeps one attached card readable beside a minion, wherever the row is", () => {
    for (const rect of ZONES)
      expect(attachedBlock(1, around(rect, 1))!.cards[0]!.width, JSON.stringify(rect)).toBeGreaterThanOrEqual(76);
  });

  it("gives up size before it costs the minions their whole cards or their place side by side", () => {
    const standing = { whole: 2, tiles: 1, stack: 0, small: 0, fan: 2 };
    for (const rect of ZONES.slice(1, 3))
      for (const [count, minions] of [
        [1, 3],
        [3, 3],
        [3, 4],
      ] as const) {
        const others = around(rect, minions);
        const { cards, rest } = attachedBlock(count, others)!;
        const what = JSON.stringify({ rect, count, minions });
        expect(standing[lying(others, rest).mode], what).toBeGreaterThanOrEqual(
          Math.min(1, standing[lying(others).mode]),
        );
        expect(cards[0]!.width, what).toBeGreaterThanOrEqual(76);
      }
  });

  it("is sized against the minions as the player lays them", () => {
    const rect = ZONES[2]!;
    const stacked = attachedBlock(3, { ...around(rect, 4), minionChoice: "stack" })!;
    const auto = attachedBlock(3, around(rect, 4))!;
    expect(stacked.cards[0]!.width).toBeGreaterThan(auto.cards[0]!.width);
  });

  it("takes no room from a villain with nothing attached", () => {
    expect(attachedBlock(0, around(RECTS[0]!, 3))).toBeNull();
  });
});
