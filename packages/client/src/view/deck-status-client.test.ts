import { describe, expect, test } from "vitest";
import { cachedDeckOption, pendingDeckOption, preconDecks, primeDeckOption, verdictOf } from "./deck-list-model.js";
import { deckStatusOf } from "./deck-status.js";
import { POOL_CARDS, POOL_DEPS, POOL_VERSION } from "../content/pool.js";

const decks = preconDecks(POOL_VERSION);

describe("deck status handoff", () => {
  test("a primed verdict becomes the deck's cached option, and a stand-in reads as Checking", () => {
    const deck = decks[0]!;
    const real = verdictOf(deck, POOL_CARDS, POOL_VERSION, POOL_DEPS);
    expect(cachedDeckOption(deck, POOL_CARDS, POOL_VERSION, POOL_DEPS)).toBeNull();
    const pending = pendingDeckOption(deck, POOL_CARDS);
    expect(pending.seatable).toBe(false);
    expect(deckStatusOf(pending).text).toBe("Checking…");
    const posted = structuredClone(real);
    const option = primeDeckOption(deck, POOL_CARDS, POOL_VERSION, POOL_DEPS, posted);
    expect(cachedDeckOption(deck, POOL_CARDS, POOL_VERSION, POOL_DEPS)).toBe(option);
    expect(option.deck).toBe(deck);
    expect(deckStatusOf(option).text).not.toBe("Checking…");
  });
});
