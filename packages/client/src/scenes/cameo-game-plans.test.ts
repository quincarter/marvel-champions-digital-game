import { beforeEach, describe, expect, test, vi } from "vitest";
import type { SealedGameState } from "@mc/engine";
import { CORE_CARDS, PLAYABLE_CARDS } from "@mc/content";
import type { SessionConfig } from "../engine/host.js";

const reads = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("../session.js", () => ({ deckStorage: () => reads }));
vi.mock("../content/game-deps.js", () => ({
  gameCardsById: () => new Map(PLAYABLE_CARDS.map((card) => [card.id as string, card])),
}));

import { cameoPlansOf, forgetCameoPlans, onCameoPlan } from "./cameo-game-plans.js";

const gameOf = (...cardIds: (string | null)[]) =>
  ({ instances: Object.fromEntries(cardIds.map((cardId, i) => [`i${i}`, { cardId }])) }) as unknown as SealedGameState;
const configOf = (seed: number) =>
  ({ seed, scenarioId: "rhino", players: [{ deckId: "mine" }] }) as unknown as SessionConfig;
const deck = {
  id: "mine",
  source: { kind: "userBuilt" },
  identityCardId: CORE_CARDS.find((card) => card.type === "hero_identity" && card.name === "Captain Marvel")!.id,
  cards: [{ cardId: "58031", quantity: 1 }],
  cameoAlly: "01002",
};

describe("the running game's planned Cameo ally (issue #1655)", () => {
  beforeEach(() => {
    forgetCameoPlans();
    reads.get.mockReset().mockResolvedValue(deck);
  });

  test("is read once for a game that has Cameo, and says when it is in", async () => {
    const arrived = vi.fn();
    const release = onCameoPlan(arrived);
    const plans = cameoPlansOf(gameOf("01002", "58031"), configOf(1))!;
    await vi.waitFor(() => expect(arrived).toHaveBeenCalledTimes(1));
    expect(plans.allyFor("mine")).toBe("01002");
    // Every state update brings a new copy of the config.
    expect(cameoPlansOf(gameOf("01002", "58031"), configOf(1))).toBe(plans);
    expect(reads.get).toHaveBeenCalledTimes(1);
    release();
  });

  test("a game with no Cameo reads nothing, until a hidden card turns out to be one", () => {
    expect(cameoPlansOf(gameOf("01002", null), configOf(2))).toBeNull();
    expect(reads.get).not.toHaveBeenCalled();
    expect(cameoPlansOf(gameOf("01002", "58031"), configOf(2))).not.toBeNull();
    expect(reads.get).toHaveBeenCalledTimes(1);
  });

  test("another game, and the same one after its table was left, read again", () => {
    cameoPlansOf(gameOf("58031"), configOf(3));
    cameoPlansOf(gameOf("58031"), configOf(4));
    forgetCameoPlans();
    cameoPlansOf(gameOf("58031"), configOf(4));
    expect(reads.get).toHaveBeenCalledTimes(3);
  });
});
