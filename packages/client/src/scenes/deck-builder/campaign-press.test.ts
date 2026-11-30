import { describe, expect, test } from "vitest";
import { POOL_CARDS, POOL_VERSION } from "../../content/pool.js";
import { identityOptions, newDeck } from "../../view/deck-builder-model.js";
import type { PoolTransport } from "../../view/pool-client.js";
import type { DeckBuilderCampaignData } from "../deck-builder.js";
import { BuilderState } from "./builder-state.js";

/** A worker that has not answered: every question stays out. */
const silent: PoolTransport = {
  usesWorker: true,
  buildsDocuments: () => true,
  setPoolSpec: () => undefined,
  setBlob: () => 1,
  askPool: () => () => undefined,
};

const hero = identityOptions(POOL_CARDS)[0]!;
const deck = { ...newDeck(hero, POOL_CARDS, "d1", POOL_VERSION, "2026-01-01"), aspects: ["justice" as const] };

function openState(context: Record<string, unknown> = {}): BuilderState {
  const state = new BuilderState();
  state.campaign = {
    runId: "r",
    seatNumber: 1,
    grants: [],
    context: { grantedCardIds: [], optionalGrantCardIds: [], ...context },
  } as unknown as DeckBuilderCampaignData;
  state.identity = hero;
  state.deck = deck;
  state.poolClient = state.makeClient(silent);
  state.refreshCampaign();
  return state;
}

const eventOf = (aspect: string) => POOL_CARDS.find((c) => c.type === "event" && "aspect" in c && c.aspect === aspect)!;

describe("a press decides on the state now, not on a worker answer that has not come", () => {
  test("a prohibited card the deck does not hold is refused while the verdict is still out", () => {
    const card = eventOf("justice");
    const state = openState({ prohibitedCardIds: [card.id as string] });
    expect(state.campaignChecking).toBe(true);
    expect(state.addRefusedNow(deck, card.id)).toBe(true);
  });

  test("a card the campaign removed is refused too", () => {
    const card = eventOf("justice");
    const state = openState({ removedFromCampaign: [{ cardId: card.id }] });
    expect(state.addRefusedNow(deck, card.id)).toBe(true);
  });

  test("a card of an aspect the deck did not choose is refused, and one of a chosen aspect is not", () => {
    const state = openState();
    expect(state.addRefusedNow(deck, eventOf("aggression").id)).toBe(true);
    expect(state.addRefusedNow(deck, eventOf("justice").id)).toBe(false);
  });

  test("a held line the campaign froze cannot be removed", () => {
    const state = openState({ frozenNonCampaignCards: [] });
    expect(state.removeRefusedNow(deck.cards[0]!.cardId)).toBe(true);
  });
});
