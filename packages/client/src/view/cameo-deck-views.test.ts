// @vitest-environment happy-dom
/** Cameo's planned ally in Deck check and the Showcase picture (issue #1655): shown beside the deck, never counted. */
import { describe, expect, it, vi } from "vitest";
import { cardId, deckId, type Deck } from "@mc/content";
import { currentCardsById, currentPool } from "../content/pool.js";
import { deckCheckPageModel } from "./deck-check-page-model.js";
import { deckShowcaseSpec } from "./deck-showcase-model.js";
import type { PlayerCardType } from "./deck-stats.js";

// The model reads one color helper from a canvas widget module, and Phaser needs a real canvas to load.
vi.mock("../ui/deck-stats-widgets.js", () => ({ costPipColor: () => 0x123456 }));

const plain: Deck = {
  id: deckId("d"),
  name: "Cameo",
  identityCardId: cardId("58001a"),
  aspects: ["leadership"],
  cards: [{ cardId: cardId("58031"), quantity: 1 }],
  poolVersion: "test",
  source: { kind: "userBuilt", createdAt: "2026-12-23T00:00:00.000Z" },
};
const planned: Deck = { ...plain, cameoAlly: cardId("01002") };

const check = (deck: Deck, typeFilter: PlayerCardType | null = null) =>
  deckCheckPageModel({
    deck,
    verdict: undefined,
    wide: true,
    inFlow: false,
    canStart: false,
    typeFilter,
    deckSort: "type",
    pictureOf: () => null as never,
    backLabel: "",
    cardScale: 1,
    desktop: true,
    backGlyph: undefined,
    tabsGlyph: undefined,
  });

const showcase = (deck: Deck) =>
  deckShowcaseSpec({
    deck,
    pool: currentPool(),
    cardsById: currentCardsById(),
    heroName: "Wonder Man",
    language: "en",
    urlOf: (source) => source?.url ?? null,
    corners: "rounded",
  });

describe("Deck check", () => {
  it("adds one group after the deck's own, holding the planned ally", () => {
    const groups = check(planned).model.cards.groups;
    const without = check(plain).model.cards.groups;
    expect(groups).toHaveLength(without.length + 1);
    const at = groups.findIndex((group) => group.title === "CAMEO PLAN · NOT IN THE DECK");
    expect(at).toBe(1);
    expect(groups[at]!.cells.map((cell) => cell.id)).toEqual(["01002"]);
    expect(groups.filter((_, i) => i !== at)).toEqual(without);
    expect(check(planned).cardIds).toContain("01002");
  });

  it("counts nothing of it: header, curve, composition and panel are as without a plan", () => {
    const { cards: _a, ...withPlan } = check(planned).model;
    const { cards: _b, ...without } = check(plain).model;
    expect(withPlan).toEqual(without);
  });

  it("leaves it out under a type filter, and when the deck has no Cameo", () => {
    expect(check(planned, "ally").cardIds).not.toContain("01002");
    expect(check({ ...planned, cards: [] }).cardIds).not.toContain("01002");
  });
});

describe("Showcase", () => {
  it("adds a last group with the ally's scan, outside the count", () => {
    const spec = showcase(planned);
    const without = showcase(plain);
    expect(spec.count).toBe(without.count);
    expect(spec.groups.slice(0, -1)).toEqual(without.groups);
    const group = spec.groups.at(-1)!;
    expect(group.label).toBe("CAMEO PLAN");
    expect(group.cards).toHaveLength(1);
    expect(group.cards[0]!.url).not.toBeNull();
  });
});
