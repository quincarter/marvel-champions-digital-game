/**
 * Issue #1164: `IdentityDeckbuilding.alliesShareTrait` (Alicia Masters), `copyLimits` (Infamous Iron Man) and
 * `offAspectAllowance.maxCardsPerAspect` (Powerhouse). Core's Spider-Man Justice precon stands in for the deck.
 *
 * Source: RRG 1.8 Appendix I "Deck Customization" (p. 50): "Any 'deckbuilding requirements' on the player's identity
 * card must be followed."
 */

import {
  CORE_CARDS,
  CORE_STARTER_DECKS,
  type AnyCard,
  type DeckContents,
  type IdentityDeckbuilding,
  type PlayerCard,
} from "@mc/content";
import { describe, expect, it } from "vitest";
import { copiesUpToLimit, validateDeck, type DeckProblem } from "./deck.js";

const SPIDER_MAN = "01001a";

const starter = (): DeckContents => {
  const deck = CORE_STARTER_DECKS.find((d) => d.id === "core-spider-man-justice");
  if (!deck) throw new Error("no Spider-Man starter deck");
  return { identityCardId: deck.identityCardId, aspects: deck.aspects, cards: deck.cards };
};
const isPlayer = (card: AnyCard): card is PlayerCard => "deckLimit" in card;
const players = CORE_CARDS.filter(isPlayer);
const poolWith = (deckbuilding: IdentityDeckbuilding): readonly AnyCard[] =>
  CORE_CARDS.map((card) =>
    card.id === SPIDER_MAN && card.type === "hero_identity" ? { ...card, deckbuilding } : card,
  );
const problemsOf = (deck: DeckContents, pool: readonly AnyCard[]): readonly DeckProblem[] => {
  const verdict = validateDeck(deck, pool);
  return verdict.ok ? [] : verdict.problems;
};
const requirement = (problems: readonly DeckProblem[]): readonly DeckProblem[] =>
  problems.filter((p) => p.code === "deckbuilding_requirement");
const without = (deck: DeckContents, ids: readonly string[]): DeckContents => ({
  ...deck,
  cards: deck.cards.filter((line) => !ids.includes(line.cardId)),
});
const plus = (deck: DeckContents, adds: readonly { card: PlayerCard; quantity: number }[]): DeckContents => ({
  ...deck,
  cards: [...deck.cards, ...adds.map(({ card, quantity }) => ({ cardId: card.id, quantity }))],
});

describe("alliesShareTrait (Alicia Masters)", () => {
  const rule: IdentityDeckbuilding = { alliesShareTrait: {} };
  const allies = players.filter((c) => c.type === "ally" && (c.aspect === "justice" || c.aspect === "basic"));
  const base = without(
    starter(),
    players.filter((c) => c.type === "ally").map((c) => c.id as string),
  );
  const pair = (() => {
    for (const a of allies)
      for (const b of allies) if (a.name !== b.name && a.traits.every((t) => !b.traits.includes(t))) return { a, b };
    throw new Error("no two Core allies without a common trait");
  })();
  const sharing = allies.find((c) => c.name !== pair.a.name && c.traits.some((t) => pair.a.traits.includes(t)));

  it("allies with no trait in common are a deckbuilding requirement problem naming them", () => {
    const deck = plus(base, [
      { card: pair.a, quantity: 1 },
      { card: pair.b, quantity: 1 },
    ]);
    const found = requirement(problemsOf(deck, poolWith(rule)));
    expect(found).toHaveLength(1);
    expect(found[0]?.message).toContain("non-identity-specific allies in the deck must share a trait");
    expect(found[0]?.cardIds).toEqual([pair.a.id, pair.b.id]);
    expect(requirement(problemsOf(deck, poolWith({})))).toEqual([]);
  });

  it("allies sharing a trait, or a single ally, are legal", () => {
    expect(sharing, "a Core ally sharing a trait with the first").toBeDefined();
    const shared = plus(base, [
      { card: pair.a, quantity: 1 },
      { card: sharing!, quantity: 1 },
    ]);
    expect(requirement(problemsOf(shared, poolWith(rule)))).toEqual([]);
    expect(requirement(problemsOf(plus(base, [{ card: pair.a, quantity: 1 }]), poolWith(rule)))).toEqual([]);
  });
});

describe("copyLimits (Infamous Iron Man)", () => {
  const deck = starter();
  const multi = deck.cards.find((line) => {
    const card = players.find((c) => c.id === line.cardId);
    return line.quantity > 1 && card?.aspect === "justice" && card.traits.length > 0;
  });
  const card = players.find((c) => c.id === multi?.cardId);
  if (!card) throw new Error("no repeated Justice card in the precon");
  const rule = (trait = card.traits[0]!): IdentityDeckbuilding => ({
    copyLimits: [{ filter: { anyAspect: true, trait }, max: 1 }],
  });

  it("caps copies of the cards its filter names and says why", () => {
    const found = problemsOf(deck, poolWith(rule())).filter((p) => p.code === "copy_limit");
    expect(found.flatMap((p) => p.cardIds)).toContain(card.id);
    expect(found[0]?.message).toContain("deckbuilding allows no more than 1 copy of any aspect");
  });

  it("leaves cards the filter does not name alone (other traits, other types)", () => {
    const limit: IdentityDeckbuilding = {
      copyLimits: [{ filter: { anyAspect: true, trait: "NO-SUCH-TRAIT" as never }, max: 1 }],
    };
    expect(problemsOf(deck, poolWith(limit))).toEqual([]);
    const basic = { copyLimits: [{ filter: { anyAspect: true, cardType: "ally" as const }, max: 1 }] };
    expect(problemsOf(deck, poolWith(basic)).filter((p) => p.code === "copy_limit")).toEqual([]);
  });

  it("copiesUpToLimit reads the same cap", () => {
    const identity = poolWith(rule()).find((c) => c.id === SPIDER_MAN);
    if (identity?.type !== "hero_identity") throw new Error("no identity");
    expect(copiesUpToLimit([], card.id, identity, poolWith(rule()))).toBe(1);
  });
});

describe("offAspectAllowance.maxCardsPerAspect (Powerhouse)", () => {
  const pick = (aspect: string, skip: readonly string[] = []): PlayerCard => {
    const found = players.find(
      (c) => c.aspect === aspect && c.deckLimit >= 2 && !skip.includes(c.name) && c.type !== "ally",
    );
    if (!found) throw new Error(`no ${aspect} card`);
    return found;
  };
  const aggression1 = pick("aggression");
  const aggression2 = pick("aggression", [aggression1.name]);
  const leadership1 = pick("leadership");
  const rule: IdentityDeckbuilding = { offAspectAllowance: { maxCardsPerAspect: 2 } };
  const deck = starter();

  it("without it the cards are refused as off-aspect", () => {
    const refused = plus(deck, [{ card: aggression1, quantity: 1 }]);
    expect(problemsOf(refused, poolWith({})).some((p) => p.code === "aspect_restriction")).toBe(true);
  });

  it("up to N from each other aspect is legal, across aspects", () => {
    const legal = plus(deck, [
      { card: aggression1, quantity: 2 },
      { card: leadership1, quantity: 2 },
    ]);
    expect(problemsOf(legal, poolWith(rule))).toEqual([]);
  });

  it("more than N from one aspect is a deckbuilding problem naming that aspect", () => {
    const over = plus(deck, [
      { card: aggression1, quantity: 2 },
      { card: aggression2, quantity: 1 },
    ]);
    const found = requirement(problemsOf(over, poolWith(rule)));
    expect(found).toHaveLength(1);
    expect(found[0]?.message).toContain("up to 2 player cards from each other aspect");
    expect(found[0]?.message).toContain("3 from Aggression");
    expect(found[0]?.cardIds).toEqual([aggression1.id, aggression2.id]);
  });

  it("works alongside the total maxCards", () => {
    const both: IdentityDeckbuilding = { offAspectAllowance: { maxCardsPerAspect: 2, maxCards: 3 } };
    const legal = plus(deck, [
      { card: aggression1, quantity: 2 },
      { card: leadership1, quantity: 2 },
    ]);
    const found = requirement(problemsOf(legal, poolWith(both)));
    expect(found).toHaveLength(1);
    expect(found[0]?.message).toContain("up to 3");
  });
});
