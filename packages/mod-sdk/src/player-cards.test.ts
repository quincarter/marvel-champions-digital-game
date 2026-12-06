/**
 * `player-cards` packs: loose basic and aspect cards with no identity, villain or encounter set. What `mc-pack validate`
 * accepts, what the build's preview leads with, and the test deck `mc-pack test` plays when the pack has none.
 */
import { describe, expect, it } from "vitest";
import { CORE_STARTER_DECKS, PLAYABLE_CARDS, type AnyCard, type PlayerCard } from "@mc/content";
import { validateDeck } from "@mc/engine";
import { assemblePack, type PackSource } from "./build.js";
import { buildPreview } from "./preview.js";
import { playSmokeGame, playerCardsTestDeck, smokeSchedule } from "./smoke.js";
import { PLAYABLE_DEPS } from "@mc/cards";
import { gameDepsWithPack } from "./game.js";
import { validatePack, type PackInput } from "./validate.js";

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

const card = (n: number, aspect: string, over: Record<string, unknown> = {}): Record<string, unknown> => ({
  id: `x.loose.0${n}`,
  type: "ally",
  name: `Loose Ally ${n}`,
  setCode: "loose",
  cycleId: "loose",
  collectorNumber: String(n),
  quantityInSet: 3,
  unique: false,
  cost: 1,
  resourceIcons: {},
  aspect,
  traits: ["AVENGER"],
  keywords: [],
  deckLimit: 3,
  text: { printed: "A loose ally.", current: "A loose ally." },
  abilities: [],
  atk: 1,
  thw: 1,
  hp: 2,
  consequentialDamage: { attack: 1, thwart: 1 },
  ...over,
});

function source(cards: Record<string, unknown>[]): PackSource {
  return {
    author: {
      id: "loose",
      version: "1.0.0",
      kind: "player-cards",
      name: "Loose Cards",
      authors: ["Tester"],
      description: "Loose player cards for the tests.",
      license: "test",
      requires: { app: ">=0.1.0" },
    },
    cards: cards as unknown as PackSource["cards"],
    abilities: {},
    decks: [],
    scenarios: [],
    assets: new Map([
      ["CREDITS.md", bytes("credits")],
      ["PERMISSION.md", bytes("permission")],
    ]),
  };
}

const issuesOf = (pack: PackInput): string[] => validatePack(pack).map((i) => `${i.path}: ${i.message}`);

describe("player-cards packs", () => {
  const pack = assemblePack(
    source([card(1, "justice"), card(2, "basic"), card(3, "justice", { name: "Loose Ally 3" })]),
  );

  it("validates with no identity, villain, scenario or encounter set", () => {
    expect(pack.manifest.kind).toBe("player-cards");
    expect(issuesOf(pack)).toEqual([]);
  });

  it("leads its store preview with its first card", () => {
    expect(buildPreview(pack).preview.featured?.cardId).toBe("x.loose.01");
  });

  it("builds a test deck from a Core precon of the pack's aspect, with the pack's cards swapped in", () => {
    const deck = playerCardsTestDeck(pack)!;
    expect(deck).not.toBeNull();
    expect(deck.aspects).toEqual(["justice"]);
    const ids = new Set(deck.cards.map((line) => String(line.cardId)));
    for (const id of ["x.loose.01", "x.loose.02", "x.loose.03"]) expect(ids.has(id)).toBe(true);
    const total = deck.cards.reduce((n, line) => n + line.quantity, 0);
    const precon = CORE_STARTER_DECKS.find((d) => d.aspects[0] === "justice")!;
    expect(total).toBe(precon.cards.reduce((n, line) => n + line.quantity, 0));
    // Signature (identity-specific) cards stay.
    const signature = deck.cards.filter((line) => {
      const found = PLAYABLE_CARDS.find((c) => String(c.id) === String(line.cardId)) as PlayerCard | undefined;
      return found?.aspect.startsWith("hero:");
    });
    expect(signature.length).toBeGreaterThan(0);
  });

  it("plans one game with that deck, and plays the pack's cards in it", () => {
    const schedule = smokeSchedule(pack, { games: 1 });
    expect(schedule.plans).toHaveLength(1);
    expect(schedule.plans[0]!.deck).toBeDefined();
    const deps = gameDepsWithPack(PLAYABLE_DEPS, pack);
    const game = playSmokeGame(pack, deps, schedule.plans[0]!, 1, schedule.maxCommands);
    expect(game.error).toBeUndefined();
    expect(game.ok).toBe(true);
    expect(game.packCardsPlayed.length).toBeGreaterThan(0);
  });

  it("adds a Permanent card on top of the precon's counted cards, so the deck stays legal (#1254)", () => {
    const withPermanent = assemblePack(
      source([
        card(1, "justice"),
        card(2, "basic"),
        card(4, "basic", { name: "Loose Ally 4", deckLimit: 1, unique: true, keywords: [{ name: "permanent" }] }),
      ]),
    );
    expect(issuesOf(withPermanent)).toEqual([]);
    const deck = playerCardsTestDeck(withPermanent)!;
    const quantityOf = (id: string): number => deck.cards.find((line) => String(line.cardId) === id)?.quantity ?? 0;
    expect(quantityOf("x.loose.04")).toBe(1);
    const total = deck.cards.reduce((n, line) => n + line.quantity, 0);
    const precon = CORE_STARTER_DECKS.find((d) => d.aspects[0] === "justice")!;
    expect(total).toBe(precon.cards.reduce((n, line) => n + line.quantity, 0) + 1);
    const schedule = smokeSchedule(withPermanent, { games: 1 });
    const game = playSmokeGame(
      withPermanent,
      gameDepsWithPack(PLAYABLE_DEPS, withPermanent),
      schedule.plans[0]!,
      1,
      schedule.maxCommands,
    );
    expect(game.error).toBeUndefined();
    expect(game.ok).toBe(true);
  });

  const permanentCard = (n: number, aspect: string): Record<string, unknown> =>
    card(n, aspect, { name: `Loose Ally ${n}`, deckLimit: 1, unique: true, keywords: [{ name: "permanent" }] });
  const totalOf = (deck: { cards: readonly { quantity: number }[] }): number =>
    deck.cards.reduce((n, line) => n + line.quantity, 0);

  it("keeps the whole precon when the pack has only Permanent cards, and adds them on top", () => {
    const onlyPermanent = assemblePack(source([permanentCard(4, "basic")]));
    const deck = playerCardsTestDeck(onlyPermanent)!;
    const precon = CORE_STARTER_DECKS.find((d) => String(deck.id) === `loose-test-${String(d.id)}`);
    expect(precon).toBeDefined();
    expect(totalOf(deck)).toBe(totalOf(precon!) + 1);
    for (const line of precon!.cards)
      expect(deck.cards.find((own) => String(own.cardId) === String(line.cardId))?.quantity).toBe(line.quantity);
  });

  const plays = (pack: PackInput): void => {
    const schedule = smokeSchedule(pack, { games: 1 });
    const game = playSmokeGame(
      pack,
      gameDepsWithPack(PLAYABLE_DEPS, pack),
      schedule.plans[0]!,
      1,
      schedule.maxCommands,
    );
    expect(game.error).toBeUndefined();
    expect(game.ok).toBe(true);
  };

  /** What the engine's deck check finds wrong with the pack's test deck. */
  const problemsOf = (pack: PackInput): string[] => {
    const deck = playerCardsTestDeck(pack)!;
    const verdict = validateDeck({ identityCardId: deck.identityCardId, aspects: deck.aspects, cards: deck.cards }, [
      ...PLAYABLE_CARDS,
      ...(pack.cards as unknown as AnyCard[]),
    ]);
    return verdict.ok ? [] : verdict.problems.map((p) => p.message);
  };

  it("adds one copy of a unique Permanent card whatever its printed deck limit", () => {
    const pack = assemblePack(
      source([
        card(1, "justice"),
        card(4, "basic", { name: "Loose Ally 4", deckLimit: 3, unique: true, keywords: [{ name: "permanent" }] }),
      ]),
    );
    const deck = playerCardsTestDeck(pack)!;
    expect(deck.cards.find((line) => String(line.cardId) === "x.loose.04")?.quantity).toBe(1);
    plays(pack);
  });

  it("builds a deck the engine accepts when a unique Permanent card shares a precon card's title", () => {
    const precon = CORE_STARTER_DECKS.find((d) => d.aspects[0] === "justice")!;
    const signature = precon.cards
      .map((line) => PLAYABLE_CARDS.find((c) => String(c.id) === String(line.cardId)) as PlayerCard | undefined)
      .find((found) => found?.aspect.startsWith("hero:") && found.unique)!;
    const pack = assemblePack(
      source([
        card(1, "justice"),
        card(4, "basic", { name: signature.name, deckLimit: 1, unique: true, keywords: [{ name: "permanent" }] }),
      ]),
    );
    expect(problemsOf(pack)).toEqual([]);
    plays(pack);
  });

  it("adds only one Permanent Starting card, since a deck may hold one Starting card", () => {
    const starting = (n: number): Record<string, unknown> =>
      card(n, "basic", {
        name: `Loose Ally ${n}`,
        deckLimit: 1,
        unique: true,
        keywords: [{ name: "permanent" }, { name: "starting" }],
      });
    const pack = assemblePack(source([card(1, "justice"), starting(4), starting(5)]));
    const deck = playerCardsTestDeck(pack)!;
    const held = deck.cards.filter((line) => ["x.loose.04", "x.loose.05"].includes(String(line.cardId)));
    expect(held.map((line) => [String(line.cardId), line.quantity])).toEqual([["x.loose.04", 1]]);
    // The one left out is named, since the games pass without it.
    expect(smokeSchedule(pack, { games: 1 }).notes.join("\n")).toContain("doesn't hold Loose Ally 5,");
    plays(pack);
  });

  it("builds a deck the engine accepts when a Permanent card shares its title with a counted card", () => {
    const pack = assemblePack(
      source([
        card(1, "justice", { name: "Shared Title", deckLimit: 1 }),
        card(4, "basic", { name: "Shared Title", deckLimit: 3, keywords: [{ name: "permanent" }] }),
      ]),
    );
    expect(problemsOf(pack)).toEqual([]);
    plays(pack);
  });

  it("picks the aspect whose precon holds the most of the pack's cards, Permanent ones included", () => {
    const mixed = assemblePack(
      source([permanentCard(4, "protection"), permanentCard(5, "protection"), card(1, "justice")]),
    );
    expect(playerCardsTestDeck(mixed)!.aspects).toEqual(["protection"]);
  });

  it("ranks aspects by the cards the built deck holds, not the ones offered", () => {
    // Three Protection Permanent Starting cards are offered, but a deck holds one Starting card: the Justice deck
    // holds both of its counted cards.
    const starting = (n: number): Record<string, unknown> =>
      card(n, "protection", {
        name: `Loose Ally ${n}`,
        deckLimit: 1,
        unique: true,
        keywords: [{ name: "permanent" }, { name: "starting" }],
      });
    const pack = assemblePack(
      source([starting(4), starting(5), starting(6), card(1, "justice"), card(2, "justice", { name: "Loose Ally 2" })]),
    );
    expect(playerCardsTestDeck(pack)!.aspects).toEqual(["justice"]);
    // The ones it leaves out are named.
    expect(smokeSchedule(pack, { games: 1 }).notes.join("\n")).toContain(
      "doesn't hold Loose Ally 4, Loose Ally 5, Loose Ally 6,",
    );
  });

  it("puts counted cards through the deck check too, so the chosen deck is legal", () => {
    // Two Justice counted Starting cards: the Justice deck takes one (a deck holds one Starting card) and stays legal.
    const countedStarting = (n: number): Record<string, unknown> =>
      card(n, "justice", { name: `Loose Ally ${n}`, keywords: [{ name: "starting" }] });
    const permanentStarting = (n: number): Record<string, unknown> =>
      card(n, "protection", {
        name: `Loose Ally ${n}`,
        deckLimit: 1,
        unique: true,
        keywords: [{ name: "permanent" }, { name: "starting" }],
      });
    const pack = assemblePack(
      source([
        countedStarting(1),
        countedStarting(2),
        permanentStarting(4),
        permanentStarting(5),
        permanentStarting(6),
      ]),
    );
    const deck = playerCardsTestDeck(pack)!;
    const held = deck.cards.filter((line) => String(line.cardId).startsWith("x.loose."));
    expect(held).toHaveLength(1);
    expect(held[0]!.quantity).toBe(1);
    expect(problemsOf(pack)).toEqual([]);
    plays(pack);
  });

  it("replaces the precon card a counted card clashes with by title, wherever it is in the list", () => {
    const precon = CORE_STARTER_DECKS.find((d) => d.aspects[0] === "justice")!;
    const lastSwappable = [...precon.cards]
      .reverse()
      .map((line) => ({ line, found: PLAYABLE_CARDS.find((c) => String(c.id) === String(line.cardId)) as PlayerCard }))
      .find(({ line, found }) => line.quantity === 1 && (found?.aspect === "justice" || found?.aspect === "basic"))!;
    const pack = assemblePack(source([card(1, "justice", { name: lastSwappable.found.name, deckLimit: 1 })]));
    const deck = playerCardsTestDeck(pack)!;
    expect(deck.cards.find((line) => String(line.cardId) === "x.loose.01")?.quantity).toBe(1);
    expect(deck.cards.some((line) => String(line.cardId) === String(lastSwappable.line.cardId))).toBe(false);
    expect(problemsOf(pack)).toEqual([]);
  });

  it("on a tie, picks the aspect whose precon takes more counted cards", () => {
    const tied = assemblePack(source([permanentCard(4, "justice"), card(1, "protection")]));
    expect(playerCardsTestDeck(tied)!.aspects).toEqual(["protection"]);
  });

  it("builds no test deck when no card is one a Core hero could hold", () => {
    const hero = assemblePack(source([card(1, "hero:x.nobody.01a")]));
    expect(playerCardsTestDeck(hero)).toBeNull();
  });
});
