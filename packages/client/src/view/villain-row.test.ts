import { describe, expect, it } from "vitest";
import type { Rect } from "./layout.js";
import { looseEnemiesLayout } from "./loose-enemies.js";
import { minionsLie } from "./minions-lie.js";
import { attachedBlock, smallMinionsLie } from "./villain-row.js";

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
  const standing = { small: 0, stack: 1, tiles: 2, whole: 3, fan: 3 };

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
          Math.min(standing.tiles, standing[lying(others).mode]),
        );
        expect(cards[0]!.width, what).toBeGreaterThanOrEqual(76);
      }
  });

  it("leaves the minions a pile before it leaves them slivers", () => {
    // The villain's row of a 1440x900 table: three attached cards as large as they could be left the six minions slivers.
    const others = around({ x: 440, y: 190, width: 678, height: 255 }, 6, 1);
    const { cards, rest } = attachedBlock(3, others)!;
    expect(lying(others, rest).mode).toBe("stack");
    expect(cards[0]!.width).toBeGreaterThanOrEqual(76);
  });

  it("leaves the minions in view at a larger card size where it does at the Standard one", () => {
    for (const rect of ZONES)
      for (const count of [1, 3])
        for (const minions of [2, 3, 4])
          for (const environments of [0, 1]) {
            const others = around(rect, minions, environments);
            const usual = attachedBlock(count, others)!;
            const standard = { rect: usual.rest, villain: null };
            const larger = attachedBlock(count, { ...others, standard })!;
            const lie = minionsLie(
              looseEnemiesLayout({ ...others, standard, rect: larger.rest, villain: null, hasVillain: false })
                .minionArea,
              minions,
              false,
            );
            expect(standing[lie.mode], JSON.stringify({ rect, count, minions, environments })).toBeGreaterThanOrEqual(
              Math.min(standing.stack, standing[lying(others, usual.rest).mode]),
            );
          }
  });

  it("is sized against the minions as the player lays them", () => {
    const rect = ZONES[2]!;
    const stacked = attachedBlock(3, { ...around(rect, 4), minionChoice: "stack" })!;
    const auto = attachedBlock(3, around(rect, 4))!;
    expect(stacked.cards[0]!.width).toBeGreaterThan(auto.cards[0]!.width);
    // A 1920x1200 table with two environments: whole minion cards would fit, but the player asked for a pile.
    const crowded = around({ x: 440, y: 190, width: 957, height: 353 }, 6, 2);
    const chosen = attachedBlock(3, { ...crowded, minionChoice: "stack" })!;
    expect(minionsLie(laid(crowded, chosen.rest).minionArea, 6, false, "stack").mode).toBe("stack");
  });

  it("takes no room from a villain with nothing attached", () => {
    expect(attachedBlock(0, around(RECTS[0]!, 3))).toBeNull();
  });
});

describe("a small table's closed minions", () => {
  const box = (width: number, height: number): Rect => ({ x: 0, y: 0, width, height });
  it("lie in the grid while its tiles have the height for their health", () => {
    expect(smallMinionsLie("auto", box(170, 80), 4, 0).mode).toBe("tiles");
  });
  it("stack, every health on its strip, where the grid would be too low for it", () => {
    const lie = smallMinionsLie("auto", box(106, 57), 4, 0);
    expect(lie.mode).toBe("stack");
    expect(lie.cards).toHaveLength(4);
    for (const { shown } of lie.cards) expect(shown.width).toBeGreaterThanOrEqual(20);
  });
  it("stand in one row, each in sight, where that has the width", () => {
    const lie = smallMinionsLie("auto", box(230, 57), 4, 0);
    expect(lie.mode).toBe("tiles");
    expect(lie.cards.map(({ rect }) => rect.height)).toEqual([57, 57, 57, 57]);
  });
  it("lie as the player chose all the same", () => {
    expect(smallMinionsLie("grid", box(106, 57), 4, 0).mode).toBe("tiles");
  });
});
