import { describe, expect, test } from "vitest";
import { validateDeck } from "@mc/engine";
import { POOL_CARDS, POOL_VERSION } from "../../content/pool.js";
import { identityOptions, newDeck } from "../../view/deck-builder-model.js";
import type { PoolTransport } from "../../view/pool-client.js";
import type { DeckBuilderCampaignData } from "../deck-builder.js";
import { BuilderState } from "./builder-state.js";
import { legalityModel, saveModel } from "./model-deck.js";

/** A worker that has not answered: it is alive and every question stays out. */
const silent: PoolTransport = {
  usesWorker: true,
  buildsDocuments: () => true,
  setPoolSpec: () => undefined,
  setBlob: () => 1,
  askPool: () => () => undefined,
};

const hero = identityOptions(POOL_CARDS)[0]!;
const deck = newDeck(hero, POOL_CARDS, "d1", POOL_VERSION, "2026-01-01");
const campaign = {
  runId: "r",
  seatNumber: 1,
  grants: [],
  context: { grantedCardIds: [], optionalGrantCardIds: [] },
} as unknown as DeckBuilderCampaignData;

function openState(): BuilderState {
  const state = new BuilderState();
  state.campaign = campaign;
  state.identity = hero;
  state.deck = deck;
  state.poolClient = state.makeClient(silent);
  return state;
}

describe("a campaign deck before the worker has judged it", () => {
  test("is checking: not shown as legal, and Save is shut", () => {
    const state = openState();
    state.refreshCampaign();
    expect(state.campaignChecking).toBe(true);
    const line = legalityModel(state);
    expect(line.ok).toBe(false);
    expect(line.text).toBe("Checking this deck…");
    expect(saveModel(state, false).save.disabled).toBe(true);
  });

  test("a press that acts on the verdict gets the engine's own, worked out at once", () => {
    const state = openState();
    state.refreshCampaign();
    const now = state.campaignModelNow();
    // The deck is short of forty, so the real verdict is not ok; the pending stand-in says it is.
    expect(now!.validation).toEqual(validateDeck(deck, POOL_CARDS, { campaign: campaign.context }));
    expect(now!.validation.ok).toBe(false);
    expect(state.campaignModel!.validation.ok).toBe(true);
  });
});
