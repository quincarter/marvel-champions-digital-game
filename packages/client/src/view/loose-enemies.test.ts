import { describe, expect, it } from "vitest";
import type { Rect } from "./layout.js";
import { looseEnemiesLayout, type LooseEnemiesInput } from "./loose-enemies.js";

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
  it("keeps every card and the minions' room on the table's zones, drawn and apart", () => {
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
              };
              const layout = looseEnemiesLayout(input);
              const card = layout.villain!;
              expect(inside(card, villain ?? rect)).toBe(true);
              expect(layout.environments).toHaveLength(environments);
              expect(layout.others).toHaveLength(otherVillains);
              const beside = [...layout.environments, ...layout.others];
              for (const [index, one] of beside.entries()) {
                expect(inside(one, rect), JSON.stringify(input)).toBe(true);
                expect(one.width).toBeGreaterThan(16);
                expect(one.height).toBeGreaterThan(16);
                for (const other of [card, ...beside.slice(index + 1)])
                  expect(overlap(one, other), JSON.stringify(input)).toBe(false);
              }
              if (minions === 0) continue;
              const room = layout.minionArea;
              expect(inside(room, rect), JSON.stringify(input)).toBe(true);
              for (const other of [card, ...beside]) expect(overlap(room, other), JSON.stringify(input)).toBe(false);
            }
  });
});

describe("where the environments and the villain lie", () => {
  it("moves an environment to the foot rather than leave three minions a single column", () => {
    // Wide enough for the environment at its side, not for two minions beside it.
    const rect = { x: 695, y: 62, width: 260, height: 330 };
    const villain = { x: 449, y: 62, width: 232, height: 330 };
    const lay = (minions: number) =>
      looseEnemiesLayout({ rect, villain, hasVillain: true, otherVillains: 0, minions, environments: 1 });
    const three = lay(3);
    expect(three.environments[0]!.y).toBeGreaterThanOrEqual(three.minionArea.y + three.minionArea.height);
    expect(three.minionArea.width).toBe(rect.width);
    // One minion needs no such room.
    const one = lay(1);
    expect(one.environments[0]!.x).toBeGreaterThanOrEqual(one.minionArea.x + one.minionArea.width);
  });

  it("draws the villain no narrower at a larger Card size where he has no spot of his own", () => {
    const rect = { x: 0, y: 0, width: 600, height: 300 };
    const base = { villain: null, hasVillain: true, otherVillains: 0, minions: 2, environments: 0 };
    const usual = looseEnemiesLayout({ ...base, rect });
    const narrowed = { ...rect, width: 400 };
    const larger = looseEnemiesLayout({ ...base, rect: narrowed, standard: { rect, villain: null } });
    expect(larger.villain!.width).toBeGreaterThanOrEqual(usual.villain!.width);
  });

  it("stands the one other villain of two up like a card, and keeps each of several large enough to read", () => {
    const rect = { x: 500, y: 68, width: 620, height: 300 };
    const others = (otherVillains: number) =>
      looseEnemiesLayout({ rect, villain: null, hasVillain: false, otherVillains, minions: 2, environments: 0 }).others;
    expect(others(1)[0]!.height).toBeGreaterThan(others(1)[0]!.width);
    for (const count of [3, 5])
      for (const slot of others(count)) {
        expect(slot.width).toBeGreaterThanOrEqual(90);
        expect(slot.height).toBeGreaterThanOrEqual(90);
      }
  });

  it("gives every card a slot in a zone with no height", () => {
    const layout = looseEnemiesLayout({
      rect: { x: 0, y: 0, width: 300, height: 0 },
      villain: null,
      hasVillain: true,
      otherVillains: 3,
      minions: 4,
      environments: 2,
    });
    expect([layout.others.length, layout.environments.length]).toEqual([3, 2]);
  });
});
