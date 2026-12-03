/**
 * #1135: a custom or mod card (one an installed pack adds) clashes on the "Cards that can't be played" sheet like any
 * built-in card. The sheet reads the pool the app runs now (`currentCardsById()`), not only the built-in cards; here an
 * installed pack is stood in for by adding one card to that pool.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AnyCard, Deck } from "@mc/content";
import * as pool from "../../content/pool.js";
import { preconDecks } from "../../view/deck-list-model.js";
import { ConflictAnswers, type NameConflictSheetData } from "./conflict-answers.js";

const CUSTOM_ID = "custom-ally-1135";
let custom: AnyCard | null = null;

vi.mock("../../content/pool.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../content/pool.js")>();
  return {
    ...real,
    currentCardsById: () =>
      custom ? new Map([...real.currentCardsById(), [CUSTOM_ID, custom]]) : real.currentCardsById(),
  };
});

const precon = (id: string): Deck => preconDecks(pool.POOL_VERSION).find((d) => (d.id as string) === `precon:${id}`)!;

const data = (decks: readonly Deck[]): NameConflictSheetData => ({
  from: "Seats",
  decks,
  swaps: [],
  kept: [],
  tableRules: { sameNameHeroAllyConflict: true },
  continueLabel: "Play",
  onChange: () => undefined,
  onContinue: () => undefined,
});

describe("ConflictAnswers with a custom card (#1135)", () => {
  afterEach(() => {
    custom = null;
  });

  it("lists a custom card that clashes with a seated hero", () => {
    const valkyrie = precon("valkyrie-aggression");
    const thor = precon("thor-aggression");
    // A card that clashes in one deck, copied under a custom id the built-in cards don't know, replacing the original.
    const clash = new ConflictAnswers(data([valkyrie, thor])).entries[0]!;
    expect(clash).toBeDefined();
    custom = { ...pool.CARDS_BY_ID.get(clash.conflict.cardId)!, id: CUSTOM_ID } as AnyCard;
    const swapIn = (deck: Deck): Deck =>
      (deck.id as string) !== clash.conflict.deckId
        ? deck
        : {
            ...deck,
            cards: [
              ...deck.cards.filter((e) => (e.cardId as string) !== clash.conflict.cardId),
              { cardId: CUSTOM_ID as never, quantity: 1 },
            ],
          };
    const entries = new ConflictAnswers(data([swapIn(valkyrie), swapIn(thor)])).entries;
    expect(entries.some((entry) => entry.conflict.cardId === CUSTOM_ID)).toBe(true);
  });
});
