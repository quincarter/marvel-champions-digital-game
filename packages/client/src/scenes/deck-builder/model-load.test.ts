import { describe, expect, test } from "vitest";
import type { CardId, Deck } from "@mc/content";
import { POOL_CARDS, POOL_VERSION, currentStarterDecks } from "../../content/pool.js";
import { identityOptions, newDeck, preconsFor } from "../../view/deck-builder-model.js";
import { beforeLoadOf } from "../../view/campaign-deck-edit-model.js";
import type { DeckBuilderCampaignData } from "../deck-builder.js";
import { BuilderState } from "./builder-state.js";
import { loadActionModel, loadChoicesOf } from "./model-load.js";

const heroes = identityOptions(POOL_CARDS);
const withPrecon = heroes.find((h) => preconsFor(h, currentStarterDecks()).length > 0)!;
const other = heroes.find((h) => h.id !== withPrecon.id)!;

function saved(hero: typeof withPrecon, id: string, name: string, updatedAt: string): Deck {
  return { ...newDeck(hero, POOL_CARDS, id, POOL_VERSION, updatedAt), name, aspects: ["justice"], updatedAt };
}

function campaignState(hero: typeof withPrecon, context: Record<string, unknown> = {}): BuilderState {
  const state = new BuilderState();
  state.campaign = {
    runId: "r",
    seatNumber: 1,
    grants: [],
    context: { grantedCardIds: [], optionalGrantCardIds: [], ...context },
  } as unknown as DeckBuilderCampaignData;
  state.identity = hero;
  state.deck = newDeck(hero, POOL_CARDS, "seat", POOL_VERSION, "2026-01-01");
  state.campaignModel = {
    editingDisabled: context.frozenNonCampaignCards !== undefined,
  } as BuilderState["campaignModel"];
  return state;
}

describe("Load a deck's choices (issue #1150)", () => {
  test("lists the hero's own saved decks, newest first, then its precons, and never another hero's deck", () => {
    const decks = [
      saved(withPrecon, "old", "Old build", "2026-01-01T00:00:00Z"),
      saved(other, "theirs", "Not this hero", "2026-03-01T00:00:00Z"),
      saved(withPrecon, "new", "New build", "2026-02-01T00:00:00Z"),
    ];
    const ids = loadChoicesOf(withPrecon, decks).map((c) => c.option.id);
    const precons = preconsFor(withPrecon, currentStarterDecks()).map((s) => `precon:${s.id as string}`);
    expect(ids).toEqual(["saved:new", "saved:old", ...precons]);
    expect(loadChoicesOf(withPrecon, decks)[0]!.name).toBe("New build");
  });
});

describe("Load a deck's button (issue #1150)", () => {
  test("is only a campaign seat's, and is gone once the deck is frozen (MC16 p. 5, MC27 p. 6)", () => {
    const plain = new BuilderState();
    plain.identity = withPrecon;
    plain.deck = newDeck(withPrecon, POOL_CARDS, "d", POOL_VERSION, "2026-01-01");
    plain.loadDecks = [];
    expect(loadActionModel(plain)).toBeNull();
    const frozen = campaignState(withPrecon, { frozenNonCampaignCards: [] });
    frozen.loadDecks = [];
    expect(loadActionModel(frozen)).toBeNull();
  });

  test("waits for the saved decks, then is live when there is something to load", () => {
    const state = campaignState(withPrecon);
    expect(loadActionModel(state)?.disabled).toBe(true);
    state.loadDecks = [];
    expect(loadActionModel(state)).toEqual({ label: "Load a deck", disabled: null });
  });

  test("says why when the hero has no saved deck and no precon", () => {
    const state = campaignState(withPrecon);
    state.loadDecks = [saved(other, "x", "Other hero", "2026-01-01T00:00:00Z")];
    expect(loadActionModel(state, [])?.disabled).toMatch(/No saved .* deck or precon to load/);
  });

  test("stays live after a failed read of the saved decks, so a press can read them again", () => {
    const state = campaignState(withPrecon);
    state.loadDecks = [];
    state.loadDecksFailed = true;
    expect(loadActionModel(state, [])?.disabled).toBeNull();
  });

  test("is live with nothing else to load once there is a deck from before a load to take back", () => {
    const state = campaignState(withPrecon);
    state.loadDecks = [];
    state.beforeLoad = beforeLoadOf(state.deck!, []);
    expect(loadActionModel(state, [])?.disabled).toBeNull();
  });

  test("is live while the saved decks are still being read once there is a deck from before a load", () => {
    const state = campaignState(withPrecon);
    state.loadDecks = null;
    state.beforeLoad = beforeLoadOf(state.deck!, []);
    expect(loadActionModel(state, [])?.disabled).toBeNull();
  });
});

describe("unsaved after a load (issue #1150)", () => {
  test("a reward a load left out counts as unsaved, even with the cards as saved", () => {
    const state = campaignState(withPrecon);
    state.savedDeck = state.deck;
    expect(state.isDirty()).toBe(false);
    state.beforeLoad = { ...beforeLoadOf(state.deck!, []), loadCut: ["reward" as CardId] };
    expect(state.isDirty()).toBe(true);
  });
});
