/** Saving a campaign seat's deck says which deck was loaded over it (issue #1655), and nothing after a plain edit. */
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { Deck } from "@mc/content";
import type { ScreenHost } from "../../services/screen-host.js";
import type { DeckBuilderSceneData } from "../deck-builder.js";
import type { DeckCheckSceneData } from "../deck-check.js";
import type { BuilderHost } from "./builder-host.js";
import { BuilderState } from "./builder-state.js";

const h = vi.hoisted(() => ({ set: vi.fn(), switched: vi.fn() }));
vi.mock("../../session.js", () => ({
  deckStorage: () => ({}),
  campaignService: () => ({
    load: async () => ({ id: "run-1", seats: [] }),
    setSeatDeck: h.set,
    switchSeatHero: h.switched,
  }),
}));

const { reviewDeck, saveDeck } = await import("./builder-flows.js");

const deck = { id: "seat", name: "Seat", identityCardId: "hero", cards: [], source: { kind: "custom" } };
const loaded = { deckId: "deck-2", deckName: "Trick shots" };

function hostOf(over: Partial<BuilderState> = {}, switchTo?: string): { host: BuilderHost; left: unknown[] } {
  const left: unknown[] = [];
  const state = new BuilderState();
  state.deck = deck as unknown as Deck;
  state.savedDeck = state.deck;
  state.campaign = {
    runId: "run-1",
    seatNumber: 1,
    grants: [],
    returnTo: { key: "campaignDossier", data: {} },
    ...(switchTo ? { switchTo } : {}),
  } as never;
  Object.assign(state, over);
  state.campaignModelNow = () => null;
  const screen = { alive: () => true, leave: (_key: string, data: unknown) => void left.push(data) };
  const host = { state, screen: screen as unknown as ScreenHost, compose: () => undefined, isWide: () => true };
  return { host: host as unknown as BuilderHost, left };
}

beforeEach(() => vi.clearAllMocks());

describe("which deck a campaign Save records", () => {
  test("an edit names none, so the run keeps the seat's; a loaded deck is named", async () => {
    await saveDeck(hostOf().host);
    expect(h.set.mock.lastCall![5]).toBeUndefined();
    await saveDeck(hostOf({ loadedFrom: loaded }).host);
    expect(h.set.mock.lastCall![5]).toEqual(loaded);
  });

  test("a hero switch records the deck loaded for the new hero, or that there is none", async () => {
    await saveDeck(hostOf({}, "namor").host);
    expect(h.switched.mock.lastCall![4]).toBeNull();
    await saveDeck(hostOf({ loadedFrom: loaded }, "namor").host);
    expect(h.switched.mock.lastCall![4]).toEqual(loaded);
  });

  test("the loaded deck survives a trip through Deck check", () => {
    const { host, left } = hostOf({ loadedFrom: loaded });
    reviewDeck(host);
    expect(((left[0] as DeckCheckSceneData).returnTo!.data as DeckBuilderSceneData).loadedFrom).toEqual(loaded);
  });
});
