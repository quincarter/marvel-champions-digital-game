import { describe, expect, it } from "vitest";
import type { InstanceId } from "@mc/engine";
import type { BoardModel } from "./board-model.js";
import { encounterPilesOf, loosePileSlots, stackedPileSlots, hintTop, PILE_HINT } from "./loose-piles.js";
import type { Rect } from "./layout.js";

const RECTS: readonly Rect[] = [
  { x: 1314, y: 72, width: 84, height: 300 },
  { x: 500, y: 300, width: 190, height: 130 },
  { x: 20, y: 20, width: 56, height: 120 },
];

describe("loosePileSlots", () => {
  it("keeps every pile in the rect and off its neighbours", () => {
    for (const rect of RECTS) {
      for (const count of [1, 2, 3, 4, 6]) {
        const slots = loosePileSlots(rect, count);
        expect(slots).toHaveLength(count);
        slots.forEach((a, i) => {
          expect(a.width).toBeGreaterThan(0);
          expect(a.x).toBeGreaterThanOrEqual(rect.x - 0.01);
          expect(a.y).toBeGreaterThanOrEqual(rect.y - 0.01);
          expect(a.x + a.width).toBeLessThanOrEqual(rect.x + rect.width + 0.01);
          expect(a.y + a.height).toBeLessThanOrEqual(rect.y + rect.height + 0.01);
          for (const b of slots.slice(i + 1)) {
            const apart =
              a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
            expect(apart).toBe(true);
          }
        });
      }
    }
  });

  it("stacks two piles in a tall rect and lays them side by side in a wide one", () => {
    const [a, b] = loosePileSlots(RECTS[0]!, 2);
    expect(b!.y).toBeGreaterThan(a!.y);
    expect(b!.x).toBe(a!.x);
    const [c, d] = loosePileSlots(RECTS[1]!, 2);
    expect(d!.x).toBeGreaterThan(c!.x);
    expect(d!.y).toBe(c!.y);
  });
});

describe("encounterPilesOf", () => {
  const model = (more: Partial<BoardModel>): BoardModel =>
    ({
      encounterPiles: { deck: 20, discard: 0 },
      encounterDeckTopArt: null,
      encounterDeckTopInstanceId: null,
      encounterDiscardTop: null,
      encounterDiscardTopInstanceId: null,
      encounterDiscard: [],
      scenarioDecks: [],
      scenarioAreas: [],
      victoryDisplay: [],
      victoryDisplayTop: null,
      ...more,
    }) as unknown as BoardModel;
  const piles = (more: Partial<BoardModel>) => encounterPilesOf(model(more), { deck: "deck", discard: "used" });
  const id = "card-1" as InstanceId;

  it("shows only the deck and discard until the scenario brings more", () => {
    expect(piles({}).map((pile) => [pile.kind, pile.name])).toEqual([
      ["encounterDeck", "deck"],
      ["encounterDiscard", "used"],
    ]);
  });

  it("gives a scenario deck with no discard no place for one", () => {
    const deck = { name: "The Show", deckCount: 4, hasDiscard: false, discard: [] };
    const kinds = piles({ scenarioDecks: [deck] as unknown as BoardModel["scenarioDecks"] }).map((pile) => pile.kind);
    expect(kinds).toContain("scenarioDeck");
    expect(kinds).not.toContain("scenarioDiscard");
  });

  it("labels a scenario area's count against its limit", () => {
    const area = { name: "collection", count: 3, limit: 5, topArt: null, instanceIds: [id] };
    const pile = piles({ scenarioAreas: [area] as unknown as BoardModel["scenarioAreas"] }).at(-1)!;
    expect(pile.countLabel).toBe("3/5");
  });

  it("shows the victory display only once it holds a card", () => {
    expect(piles({}).some((pile) => pile.kind === "victoryDisplay")).toBe(false);
    expect(piles({ victoryDisplay: [id] }).at(-1)!.kind).toBe("victoryDisplay");
  });
});

it("stands two piles one over the other in a tall place and side by side in a wide one", () => {
  const tall: Rect = { x: 10, y: 20, width: 50, height: 104 };
  const wide: Rect = { x: 10, y: 20, width: 104, height: 50 };
  expect(stackedPileSlots(tall, 2)).toEqual([
    { x: 10, y: 20, width: 50, height: 50 },
    { x: 10, y: 74, width: 50, height: 50 },
  ]);
  // Too low to stack: a count is still read.
  for (const slot of stackedPileSlots({ x: 0, y: 0, width: 60, height: 44 }, 2)) expect(slot.height).toBe(44);
  expect(stackedPileSlots(wide, 2)).toEqual([
    { x: 10, y: 20, width: 50, height: 50 },
    { x: 64, y: 20, width: 50, height: 50 },
  ]);
});

describe("a key's glyph on a pile", () => {
  it("keeps clear of a count in the middle, of the low word under it, and of a plate at the foot", () => {
    expect(hintTop({ height: 112 }, 0)).toBe(112 - PILE_HINT - 4);
    expect(hintTop({ height: 80 }, 0, true)).toBe(2);
    // A larger hint needs more room under the count.
    expect(hintTop({ height: 82 }, 0)).toBe(64);
    expect(hintTop({ height: 82 }, 0, false, 18)).toBe(2);
    expect(hintTop({ height: 112 }, 27)).toBe(56);
    expect(hintTop({ height: 112 }, null)).toBe(56);
  });
});
