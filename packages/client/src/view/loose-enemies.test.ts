import { describe, expect, it } from "vitest";
import type { Rect } from "./layout.js";
import {
  attachedBlock,
  looseEnemiesLayout,
  MINION_TILE_MIN_WIDTH,
  NAME_BAND,
  PANEL_MIN_HEIGHT,
  type LooseEnemiesInput,
} from "./loose-enemies.js";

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
const spot = (rect: Rect): Rect => ({ x: rect.x - 298, y: rect.y, width: 288, height: rect.height });

describe("looseEnemiesLayout", () => {
  it("keeps every card on the table's zones, drawn and apart", () => {
    for (const rect of RECTS)
      for (const villain of [spot(rect), null])
        for (const minions of [0, 1, 2, 4, 7])
          for (const environments of [0, 1, 3])
            for (const otherVillains of [0, 3, 5]) {
              const input: LooseEnemiesInput = {
                rect,
                villain,
                hasVillain: true,
                otherVillains,
                minions,
                environments,
                attachments: 2,
                chipRoom: minions > 0 ? 26 : 0,
              };
              const layout = looseEnemiesLayout(input);
              const card = layout.villain!.card;
              expect(inside(card, villain ?? rect)).toBe(true);
              expect(layout.minions).toHaveLength(minions);
              expect(layout.environments).toHaveLength(environments);
              expect(layout.others).toHaveLength(otherVillains);
              const beside = [...(layout.scroll ? [] : layout.minions), ...layout.environments, ...layout.others];
              for (const [index, one] of beside.entries()) {
                expect(inside(one, rect), JSON.stringify(input)).toBe(true);
                expect(one.width).toBeGreaterThan(16);
                expect(one.height).toBeGreaterThan(16);
                for (const other of [card, ...beside.slice(index + 1)])
                  expect(overlap(one, other), JSON.stringify(input)).toBe(false);
              }
            }
  });

  it("leaves room for the attachments' edges beside the villain, wherever it stands", () => {
    for (const rect of RECTS)
      for (const villain of [spot(rect), null]) {
        const layout = looseEnemiesLayout({
          rect,
          villain,
          hasVillain: true,
          otherVillains: 0,
          minions: 2,
          environments: 0,
          attachments: 2,
          chipRoom: 0,
        });
        const { card, edgeRoom } = layout.villain!;
        expect(edgeRoom.width).toBeGreaterThanOrEqual(44);
        expect(edgeRoom.x + edgeRoom.width).toBe(card.x);
      }
  });

  it("gives crowded minions a second row rather than shrink them into one", () => {
    const rect = RECTS[0]!;
    const base = { rect: { ...rect, width: 340 }, villain: spot(rect), hasVillain: true, chipRoom: 0 };
    const four = looseEnemiesLayout({ ...base, otherVillains: 0, minions: 4, environments: 0, attachments: 0 });
    expect(new Set(four.minions.map((slot) => slot.y)).size).toBe(2);
    expect(four.minions[0]!.width).toBeGreaterThan(100);
  });
});

/** The minions' zone and the villain's spot as a loose table places them: a desktop, a tablet each way up. */
const ZONES = [
  { rect: { x: 952, y: 67, width: 327, height: 301 }, villain: { x: 629, y: 67, width: 305, height: 301 } },
  { rect: { x: 798, y: 62, width: 245, height: 278 }, villain: { x: 514, y: 62, width: 270, height: 278 } },
  { rect: { x: 28, y: 294, width: 512, height: 157 }, villain: { x: 612, y: 62, width: 180, height: 218 } },
];
/** The same zones at Card size 1.25 and 1.5, where they grow downward: [minions' height, villain's height]. */
const GROWN = [
  [
    [386, 386],
    [471, 471],
  ],
  [
    [355, 355],
    [432, 432],
  ],
  [
    [203, 277],
    [250, 335],
  ],
] as const;

const table = (index: number, minions: number, scale = 1, environments = 0) => {
  const { rect, villain } = ZONES[index]!;
  const [height, villainHeight] = scale === 1 ? [rect.height, villain.height] : GROWN[index]![scale === 1.25 ? 0 : 1]!;
  return looseEnemiesLayout({
    rect: { ...rect, height },
    villain: { ...villain, height: villainHeight },
    hasVillain: true,
    otherVillains: 0,
    minions,
    environments,
    attachments: 4,
    chipRoom: 26,
    ...(scale > 1 ? { standard: { rect, villain } } : {}),
  });
};

describe("looseEnemiesLayout at a table's own zones", () => {
  it("never gives a minion's panel less than its stats and attachments need", () => {
    for (const index of [0, 1, 2])
      for (let minions = 1; minions <= 8; minions += 1)
        for (const environments of [0, 1]) {
          const layout = table(index, minions, 1, environments);
          for (const slot of layout.minions) {
            const panel = slot.height - layout.band;
            expect(panel, `zone ${index}, ${minions} minions`).toBeGreaterThanOrEqual(PANEL_MIN_HEIGHT);
            expect(slot.y + slot.height).toBeLessThanOrEqual(layout.minionArea.y + layout.minionArea.height + 0.5);
          }
          if (layout.band > 0) expect(layout.band).toBe(NAME_BAND);
        }
  });

  it("scrolls when they do not fit, and only then runs past the zone", () => {
    expect(table(0, 2).scroll).toBe(false);
    const crowded = table(0, 12);
    expect(crowded.scroll).toBe(true);
    const right = crowded.minionArea.x + crowded.minionArea.width;
    expect(Math.max(...crowded.minions.map((slot) => slot.x + slot.width))).toBeGreaterThan(right);
  });

  it("draws nothing smaller at a larger Card size, and keeps as many attachment edges", () => {
    for (const index of [0, 1, 2])
      for (let minions = 1; minions <= 8; minions += 1) {
        const standard = table(index, minions);
        for (const scale of [1.25, 1.5]) {
          const grown = table(index, minions, scale);
          const at = `zone ${index}, ${minions} minions at ${scale}`;
          expect(grown.minions[0]!.width, at).toBeGreaterThanOrEqual(standard.minions[0]!.width - 1);
          expect(grown.villain!.card.width, at).toBeGreaterThanOrEqual(standard.villain!.card.width);
          const edges = (layout: typeof grown): number => Math.min(4, Math.floor(layout.villain!.edgeRoom.width / 22));
          expect(edges(grown), at).toBeGreaterThanOrEqual(edges(standard));
        }
      }
  });

  it("moves an environment to the foot rather than stack three minions in one column", () => {
    for (const index of [0, 1]) {
      const layout = table(index, 3, 1, 1);
      expect(new Set(layout.minions.map((slot) => slot.x)).size, `zone ${index}`).toBeGreaterThan(1);
    }
  });

  it("fits three and four minions on a small tablet without scrolling", () => {
    const rect = { x: 695, y: 62, width: 200, height: 257 };
    for (const minions of [3, 4]) {
      const layout = looseEnemiesLayout({
        rect,
        villain: { x: 449, y: 62, width: 232, height: 257 },
        hasVillain: true,
        otherVillains: 0,
        minions,
        environments: 0,
        attachments: 0,
        chipRoom: 26,
      });
      expect(layout.scroll, `${minions} minions`).toBe(false);
    }
  });

  it("uses a taller zone for a second row of larger cards", () => {
    const one = table(0, 3);
    const grown = table(0, 3, 1.5);
    expect(new Set(grown.minions.map((slot) => slot.y)).size).toBeGreaterThan(1);
    expect(grown.minions[0]!.height).toBeGreaterThan(one.minions[0]!.height * 1.25);
    const right = grown.minionArea.x + grown.minionArea.width;
    for (const slot of grown.minions) {
      expect(slot.x + slot.width).toBeLessThanOrEqual(right + 0.5);
      expect(slot.y + slot.height).toBeLessThanOrEqual(grown.minionArea.y + grown.minionArea.height + 0.5);
    }
  });

  it("gives a solo game's three minions two rows the width of the column", () => {
    const layout = looseEnemiesLayout({
      rect: { x: 695, y: 62, width: 200, height: 257 },
      villain: { x: 449, y: 62, width: 232, height: 257 },
      hasVillain: true,
      otherVillains: 0,
      minions: 3,
      environments: 0,
      attachments: 0,
      chipRoom: 0,
    });
    expect(layout.scroll).toBe(false);
    expect(layout.minions[0]!.width).toBeGreaterThanOrEqual(MINION_TILE_MIN_WIDTH);
    expect(layout.minions[0]!.height).toBeGreaterThanOrEqual(124);
  });

  it("gives every card a slot in a zone with no height", () => {
    const layout = looseEnemiesLayout({
      rect: { x: 0, y: 0, width: 300, height: 0 },
      villain: null,
      hasVillain: true,
      otherVillains: 3,
      minions: 4,
      environments: 2,
      attachments: 1,
      chipRoom: 26,
    });
    expect([layout.minions.length, layout.others.length, layout.environments.length]).toEqual([4, 3, 2]);
  });
});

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
    chipRoom: minions > 0 ? 26 : 0,
  });
  const laid = (others: ReturnType<typeof around>, rect = others.rect) =>
    looseEnemiesLayout({ ...others, rect, villain: null, hasVillain: false, attachments: 0 });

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
          for (const one of [...(layout.scroll ? [] : layout.minions), ...layout.environments, ...layout.others]) {
            expect(inside(one, rect), what).toBe(true);
            for (const card of cards) expect(overlap(one, card), what).toBe(false);
          }
        }
  });

  it("leaves every minion in view at a larger card size that it leaves at the Standard one", () => {
    for (const rect of ZONES)
      for (const count of [1, 3])
        for (const minions of [2, 3, 4])
          for (const environments of [0, 1]) {
            const others = around(rect, minions, environments);
            const usual = attachedBlock(count, others)!;
            const standard = { rect: usual.rest, villain: null };
            const larger = attachedBlock(count, { ...others, standard })!;
            const scrolls = (rest: Rect, floor = {}) =>
              looseEnemiesLayout({ ...others, ...floor, rect: rest, villain: null, hasVillain: false, attachments: 0 })
                .scroll;
            if (!scrolls(usual.rest))
              expect(scrolls(larger.rest, { standard }), JSON.stringify({ rect, count, minions, environments })).toBe(
                false,
              );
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

  it("gives up size before it costs the minions their cards or their place in view", () => {
    for (const rect of ZONES.slice(1, 3))
      for (const [count, minions] of [
        [1, 3],
        [3, 3],
        [3, 4],
      ] as const) {
        const others = around(rect, minions);
        const { cards, rest } = attachedBlock(count, others)!;
        const [alone, beside] = [laid(others), laid(others, rest)];
        const what = JSON.stringify({ rect, count, minions });
        expect(beside.scroll, what).toBe(alone.scroll);
        if (rect.height > 200) expect(beside.tiles, what).toBe(alone.tiles);
        expect(cards[0]!.width, what).toBeGreaterThanOrEqual(76);
      }
  });

  it("takes no room from a villain with nothing attached", () => {
    expect(attachedBlock(0, around(RECTS[0]!, 3))).toBeNull();
  });
});
