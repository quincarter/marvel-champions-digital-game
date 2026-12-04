import {
  CORE_STARTER_DECKS,
  PLAYABLE_CARDS,
  cardId,
  deckFromStarterDeck,
  deckId,
  type Deck,
  type HeroIdentityCard,
} from "@mc/content";
import { checkRoomDecks, playerOfRoomDeck, roomDeckOf } from "../live/room-deck.js";
import { packsUsedBySeats, poolWithPacks, type PackRuntime } from "../packs/pack-runtime.js";
import { describe, expect, it } from "vitest";
import { duplicateDeck, resetToPrecon } from "./deck-builder-model.js";
import { deckBuilderNarrowFocusOrder } from "./deck-builder-tabs.js";
import { deckBuilderFocusOrder } from "./screen-focus.js";
import { exportDecklistText, importFromPasteText } from "./deck-import-model.js";
import { corePlayerFromDeck } from "./deck-seat.js";

/** Issue #1186: a deck's chosen identity printing rides to its seat, its copies and its decklist text. */
const SPIDER = PLAYABLE_CARDS.find((card) => card.id === "01001a") as HeroIdentityCard;
const POOL = PLAYABLE_CARDS.map((card) =>
  card.id === SPIDER.id
    ? { ...SPIDER, alternatePrintings: [{ id: cardId("x.test.01g"), name: "Guardian", hero: { traits: [] } }] }
    : card,
);
const DECK: Deck = {
  id: deckId("d1"),
  name: "Guardian Spidey",
  identityCardId: SPIDER.id,
  aspects: ["justice"],
  cards: [{ cardId: cardId("01005"), quantity: 2 }],
  poolVersion: "test",
  source: { kind: "userBuilt", createdAt: "2026-12-03T00:00:00.000Z" },
  identityPrinting: cardId("x.test.01g"),
};

describe("deck identity printing", () => {
  it("seats the printing, and a deck without one seats none", () => {
    expect(corePlayerFromDeck(DECK)).toMatchObject({ identityPrinting: "x.test.01g" });
    const { identityPrinting: _printing, ...plain } = DECK;
    expect("identityPrinting" in corePlayerFromDeck(plain)).toBe(false);
  });

  it("keeps the printing on a duplicate", () => {
    expect(duplicateDeck(DECK, "d2", "2026-12-03T00:00:00.000Z").identityPrinting).toBe("x.test.01g");
  });

  it("exports the printing in the decklist text and imports it back", () => {
    const text = exportDecklistText(DECK, POOL);
    const back = importFromPasteText(text, { pool: POOL, poolVersion: "test", now: () => "now", newId: () => "d3" });
    expect(back.ok && back.deck.identityPrinting).toBe("x.test.01g");
  });
});

describe("a pack printing a base-game identity (issue #1186)", () => {
  const FF = { identityCardId: SPIDER.id, id: cardId("x.ff.10f"), name: "Future Foundation", hp: 11 };
  const PACK: PackRuntime = {
    id: "ff",
    version: "1.0.0",
    name: "FF",
    requires: [],
    cards: [],
    abilities: {},
    decks: [],
    printings: [FF],
  };
  const starter = CORE_STARTER_DECKS.find((deck) => deck.identityCardId === SPIDER.id)!;
  const deck: Deck = {
    ...deckFromStarterDeck(starter, "test"),
    source: { kind: "userBuilt", createdAt: "now" },
    identityPrinting: FF.id,
  };

  it("joins the pool and marks the pack as used by a seat that seats its printing", () => {
    const pool = poolWithPacks(PLAYABLE_CARDS, [PACK]);
    expect((pool.find((card) => card.id === SPIDER.id) as HeroIdentityCard).alternatePrintings).toEqual([
      { id: FF.id, name: FF.name, hp: 11 },
    ]);
    const seat = corePlayerFromDeck(deck);
    expect(packsUsedBySeats([seat], [PACK])).toEqual([PACK]);
    expect(packsUsedBySeats([corePlayerFromDeck({ ...deck, identityPrinting: undefined } as never)], [PACK])).toEqual(
      [],
    );
  });

  it("rides a live room: the deck names the pack, the seat keeps the printing, and the host checks it", () => {
    const room = roomDeckOf(deck, "Spider-Man", [PACK])!;
    expect(room).toMatchObject({ identityPrinting: FF.id, mods: [{ id: "ff", version: "1.0.0" }] });
    expect(playerOfRoomDeck(room)).toMatchObject({ identityPrinting: FF.id });
    const allowed = [{ id: "ff", version: "1.0.0" }];
    const judge = (mods: typeof allowed) =>
      checkRoomDecks({ seats: [{ seat: "s1", deck: room }], allowed: mods, loaded: [PACK], basePool: PLAYABLE_CARDS });
    expect(judge(allowed)).toEqual([{ seat: "s1", ok: true }]);
    const unknown = checkRoomDecks({
      seats: [{ seat: "s1", deck: { ...room, mods: [], identityPrinting: "x.ff.99" } }],
      allowed: [],
      loaded: [PACK],
      basePool: PLAYABLE_CARDS,
    });
    expect(unknown[0]).toMatchObject({ ok: false, code: "unknown-card" });
  });
});

describe("the deck builder's focus order with printings (issue #1186)", () => {
  it("puts the printing options before the aspects, wide and narrow", () => {
    const wide = deckBuilderFocusOrder({
      identityChosen: true,
      identityIds: [],
      printingIds: ["main", "x.t.1g"],
      aspectIds: ["justice"],
      typeFilterIds: [],
      poolCardIds: [],
    });
    expect(wide.slice(wide.indexOf("printing:main"), wide.indexOf("aspect:justice") + 1)).toEqual([
      "printing:main",
      "printing:x.t.1g",
      "aspect:justice",
    ]);
    const narrow = deckBuilderNarrowFocusOrder({
      tab: "deck",
      tabs: ["pool", "deck", "games"],
      campaign: false,
      filtersFolded: false,
      filtersOpen: false,
      filterTextEntered: false,
      printingIds: ["main"],
      aspectIds: ["justice"],
      typeFilterIds: [],
      quickFilterIds: [],
      oddsIds: [],
      poolCardIds: [],
      rewardIds: [],
      showDelete: false,
      showFreeze: false,
      showLoad: false,
      gamesIds: [],
    } as Parameters<typeof deckBuilderNarrowFocusOrder>[0]);
    expect(narrow.indexOf("printing:main")).toBeLessThan(narrow.indexOf("aspect:justice"));
  });
});

describe("a precon reset over a deck with a printing", () => {
  it("keeps the deck's identity, so the printing it chose stays valid", () => {
    const reset = resetToPrecon(DECK, SPIDER, CORE_STARTER_DECKS)!;
    expect(reset.identityCardId).toBe(DECK.identityCardId);
    expect(reset.identityPrinting).toBe("x.test.01g");
  });
});
