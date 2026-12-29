import { describe, expect, it } from "vitest";
import type { FormCardView, SeparateDeckPile } from "./board-model.js";
import { rectsOverlap, type Rect, type TableSide } from "./layout.js";
import { foldedOwnCards, heroAside, ownCards, ownColumn, pressPlaces } from "./own-cards.js";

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
  const at = (stackTop: number) => ({ stackTop, tagFoot: 60 });
  const inside = (cards: readonly Rect[], stackTop: number) => {
    for (const card of cards) {
      expect(card.y + card.height).toBeLessThan(stackTop);
      expect(card.x + card.width).toBeLessThanOrEqual(side.info.x + side.info.width);
    }
  };

  it("lays the hero's own cards first and the campaign's after them, in one row over the name", () => {
    const { own, campaign, top } = heroAside(side, { own: 2, campaign: 2 }, at(640))!;
    expect([...own, ...campaign].every((card) => card.y === top)).toBe(true);
    inside([...own, ...campaign], 640);
    expect(campaign[0]!.x).toBeGreaterThan(own.at(-1)!.x + own.at(-1)!.width);
  });

  it("puts the campaign's in a row over them once one row is too narrow for all", () => {
    const { own, campaign, top } = heroAside(side, { own: 3, campaign: 3 }, at(640))!;
    expect(own).toHaveLength(3);
    inside(own, 640);
    inside(campaign, own[0]!.y);
    expect(top).toBe(campaign[0]!.y);
  });

  it("gives the campaign's up first where the face has no room for both, then the hero's own", () => {
    const low = heroAside(side, { own: 3, campaign: 3 }, at(440))!;
    expect([low.own.length, low.campaign.length]).toEqual([3, 0]);
    expect(heroAside(side, { own: 3, campaign: 3 }, at(340))).toBeNull();
    expect(heroAside(side, { own: 0, campaign: 7 }, at(640))).toBeNull();
  });

  it("gives them up, the campaign's first, where the hero's own card would be tucked away", () => {
    const shown: TableSide = { ...side, card: { mode: "shown", under: "edge", peek: 20 } };
    // His card is told at 180 high under a face that keeps 15% of the side: from 6 over the words up to 169.
    const lengths = (stackTop: number) => {
      const aside = heroAside(shown, { own: 3, campaign: 3 }, at(stackTop));
      return aside && [aside.own.length, aside.campaign.length];
    };
    expect(lengths(640)).toEqual([3, 3]);
    expect(lengths(500)).toEqual([3, 0]);
    expect(lengths(400)).toBeNull();
  });
});

describe("pressPlaces", () => {
  const card = (x: number, y: number, width: number, height = 60): Rect => ({ x, y, width, height });

  it("grows a small card to a finger's reach, and no farther than halfway to the next", () => {
    expect(pressPlaces([card(100, 0, 22)])).toEqual([card(89, 0, 44)]);
    const [one, two, under] = pressPlaces([card(100, 0, 22, 30), card(128, 0, 22, 30), card(100, 36, 22, 30)]);
    expect(one).toEqual({ x: 89, y: -7, width: 36, height: 40 });
    expect(two).toEqual({ x: 125, y: -7, width: 36, height: 40 });
    expect(under).toEqual({ x: 89, y: 33, width: 44, height: 40 });
  });

  it("leaves one that is large enough as it is", () => {
    expect(pressPlaces([card(0, 0, 66, 92)])).toEqual([card(0, 0, 66, 92)]);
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
      expect(card.height).toBeGreaterThanOrEqual(54);
      expect(card.y + card.height).toBeLessThanOrEqual(at.y + at.height);
      expect(card.x + card.width).toBeLessThan(rest.x);
      for (const other of cards.slice(index + 1)) expect(rectsOverlap(card, other)).toBe(false);
    });
    expect(rest.x + rest.width).toBe(area.x + area.width);
  });

  it("stays narrow in a low place, so the cards in play keep their room", () => {
    // Two cards that need a few px more go under a raised card; three take two narrow columns.
    expect(ownColumn(area, 2, 104).rest.x - area.x).toBeLessThan(55);
    expect(ownColumn(area, 3, 114).rest.x - area.x).toBeLessThan(105);
    expect(ownColumn(area, 3, 92).rest.x - area.x).toBeLessThan(165);
  });

  it("stays narrow in a low place, so the cards in play keep their room", () => {
    const taken = (count: number, clear: number) => ownColumn(area, count, clear).rest.x - area.x;
    // Two cards that need a few px more go under a raised card; three take two or three narrow columns.
    expect(taken(2, 104)).toBeLessThan(55);
    expect(taken(3, 114)).toBeLessThan(105);
    expect(taken(3, 92)).toBeLessThan(165);
  });

  it("keeps a card readable where a raised hand card leaves its place next to nothing", () => {
    for (const clear of [29, 0, -40]) {
      const { cards } = ownColumn({ ...area, height: 140 }, 3, clear);
      expect(cards.map(({ y, height }) => ({ y, height }))).toEqual(Array(3).fill({ y: area.y, height: 54 }));
    }
  });
});
