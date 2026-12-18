/**
 * A builder opened from another screen (Take your seats' Tinkerer, #1558) still names the saved deck when its Back goes
 * home after a trip through Deck check: Review carries the saved id, and a reopened builder falls back to the stored deck.
 */
import { describe, expect, test, vi } from "vitest";
import type { Deck } from "@mc/content";
import type { ScreenHost } from "../../services/screen-host.js";
import type { DeckBuilderSceneData } from "../deck-builder.js";
import type { DeckCheckSceneData } from "../deck-check.js";
import type { BuilderHost } from "./builder-host.js";
import { BuilderState } from "./builder-state.js";

vi.mock("../../session.js", () => ({ deckStorage: () => ({}), campaignService: () => ({}) }));

const { goBack, reviewDeck } = await import("./builder-flows.js");

const deck = {
  id: "deck-1",
  name: "Mine",
  identityCardId: "hero",
  cards: [],
  source: { kind: "custom" },
} as unknown as Deck;
const returnTo = { key: "Seats", data: { draft: "x" } };

function hostOf(state: BuilderState): { host: BuilderHost; left: { key: string; data: unknown }[] } {
  const left: { key: string; data: unknown }[] = [];
  const screen = {
    alive: () => true,
    leave: (key: string, data: unknown) => void left.push({ key, data }),
  } as unknown as ScreenHost;
  const host = { state, screen, compose: () => undefined, isWide: () => true } as unknown as BuilderHost;
  return { host, left };
}

describe("Back after Review in a builder with a return trip", () => {
  test("Review carries the saved deck's id and the return trip to Deck check", () => {
    const state = new BuilderState();
    state.deck = deck;
    state.savedDeck = deck;
    state.savedDeckId = "deck-1";
    state.returnTo = returnTo as never;
    const { host, left } = hostOf(state);
    reviewDeck(host);
    const sent = left[0]!.data as DeckCheckSceneData;
    const back = sent.returnTo!.data as DeckBuilderSceneData;
    expect(back.savedDeckId).toBe("deck-1");
    expect(back.returnTo).toEqual(returnTo);
  });

  test("Back reports the stored deck even when this visit made no Save", () => {
    const state = new BuilderState();
    state.deck = deck;
    state.savedDeck = deck;
    state.returnTo = returnTo as never;
    const { host, left } = hostOf(state);
    goBack(host);
    expect(left).toEqual([{ key: "Seats", data: { draft: "x", focusDeckId: "deck-1" } }]);
  });

  test("an unsaved deck goes back with no deck named", () => {
    const state = new BuilderState();
    state.returnTo = returnTo as never;
    const { host, left } = hostOf(state);
    goBack(host);
    expect(left).toEqual([{ key: "Seats", data: { draft: "x" } }]);
  });
});
