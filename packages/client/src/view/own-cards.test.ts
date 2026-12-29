import { describe, expect, it } from "vitest";
import type { FormCardView, SeparateDeckPile } from "./board-model.js";
import { rectsOverlap, type Rect, type TableSide } from "./layout.js";
import { foldedOwnCards, heroAside, ownCards, ownColumn } from "./own-cards.js";

const form = (instanceId: string) => ({ instanceId, name: instanceId }) as unknown as FormCardView;
const deck = (name: string, more: Partial<SeparateDeckPile> = {}) =>
  ({ name, hasDiscard: false, outside: [], ...more }) as unknown as SeparateDeckPile;

describe("ownCards", () => {
  const energy = { formType: "energy", title: "Energy forms", cards: ["gamma", "photon", "pulsar"].map(form) };

  it("has every form card, and each deck with its used pile and what is out of it", () => {
    const outside = [{ instanceId: "hydra" }] as unknown as SeparateDeckPile["outside"];
    const decks = [deck("Invocation", { hasDiscard: true }), deck("Labor", { outside }), deck("Gift")];
    expect(ownCards({ formCards: [energy], separateDecks: decks }).map((own) => own.key)).toEqual([
      "gamma",
      "photon",
      "pulsar",
      "deck:Invocation",
      "used:Invocation",
      "deck:Labor",
      "out:Labor",
      "deck:Gift",
    ]);
  });

  it("folds a set of forms onto one tile, and no card that is alone", () => {
    const mass = { formType: "mass", title: "Mass form", cards: [form("dense")] };
    const folded = foldedOwnCards({ formCards: [energy, mass], separateDecks: [deck("Ninja")] });
    expect(folded.map((own) => own.kind)).toEqual(["forms", "form", "deck"]);
  });
});

describe("heroAside", () => {
  const side: TableSide = {
    rect: { x: 0, y: 40, width: 300, height: 860 },
    info: { x: 12, y: 600, width: 240, height: 230 },
    lean: { edge: "right", by: 50 },
  };
  const inside = (cards: readonly Rect[], stackTop: number) => {
    for (const card of cards) {
      expect(card.y + card.height).toBeLessThan(stackTop);
      expect(card.x + card.width).toBeLessThanOrEqual(side.info.x + side.info.width);
    }
  };

  it("lays the hero's own cards first and the campaign's after them, in one row over the name", () => {
    const { own, campaign, top } = heroAside(side, { own: 2, campaign: 2 }, 640);
    expect([...own, ...campaign].every((card) => card.y === top)).toBe(true);
    inside([...own, ...campaign], 640);
    expect(campaign[0]!.x).toBeGreaterThan(own.at(-1)!.x + own.at(-1)!.width);
  });

  it("puts the campaign's in a row over them once one row is too narrow for all", () => {
    const { own, campaign, top } = heroAside(side, { own: 3, campaign: 3 }, 640);
    expect(own).toHaveLength(3);
    inside(own, 640);
    inside(campaign, own[0]!.y);
    expect(top).toBe(campaign[0]!.y);
  });

  it("gives the campaign's up first where the face has no room for both, then the hero's own", () => {
    expect(heroAside(side, { own: 3, campaign: 3 }, 440)).toMatchObject({ campaign: [] });
    expect(heroAside(side, { own: 3, campaign: 3 }, 440).own).toHaveLength(3);
    expect(heroAside(side, { own: 3, campaign: 3 }, 340)).toEqual({ own: [], campaign: [], top: 340 });
    expect(heroAside(side, { own: 0, campaign: 7 }, 640).campaign).toEqual([]);
  });
});

describe("ownColumn", () => {
  const area: Rect = { x: 300, y: 400, width: 800, height: 300 };

  it.each([
    [1, 300],
    [2, 300],
    [3, 300],
    [3, 150],
    [5, 200],
  ])("lays %i cards whole and apart in a place %i high, and leaves the rest of it", (count, height) => {
    const at = { ...area, height };
    const { cards, rest } = ownColumn(at, count);
    cards.forEach((card, index) => {
      expect(card.height).toBeGreaterThanOrEqual(50);
      expect(card.y + card.height).toBeLessThanOrEqual(at.y + at.height);
      expect(card.x + card.width).toBeLessThan(rest.x);
      for (const other of cards.slice(index + 1)) expect(rectsOverlap(card, other)).toBe(false);
    });
    expect(rest.x + rest.width).toBe(area.x + area.width);
  });
});
