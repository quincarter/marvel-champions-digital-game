/** A scheme panel's `icons` are the engine's count: what the card prints and what it gains. */

import { describe, expect, test } from "vitest";
import type { AbilityId, CardId } from "@mc/content";
import type { EngineDeps, GameState } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { schemePanel } from "./board-model.js";

const GAINS = "test-scheme.constant" as AbilityId;

describe("a scheme panel's icons", () => {
  test("carry the printed icon and one the card gains", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await store.start({
      scenarioId: "rhino",
      difficulty: "standard",
      players: [{ starterDeckId: "core-spider-man-justice" }],
      seed: 7,
    });
    const game = store.state.game!;
    // Breakin' & Takin' (a printed hazard icon), put into play with a rule that gives it an acceleration icon.
    const printed = game.cardPool["01107" as CardId]!;
    const card = { ...printed, id: "test-scheme" as CardId, abilities: [{ id: GAINS }] } as typeof printed;
    const id = game.encounterDecks[game.villains[0]!.encounterDeckId]!.deck[0]!;
    const state: GameState = {
      ...game,
      cardPool: { ...game.cardPool, [card.id]: card },
      instances: { ...game.instances, [id]: { ...game.instances[id]!, cardId: card.id, faceup: true } },
      villainArea: [...game.villainArea, id],
    };
    const deps: EngineDeps = {
      ...POOL_DEPS,
      abilities: {
        ...POOL_DEPS.abilities,
        [GAINS]: {
          trigger: {
            kind: "constant",
            rules: [{ kind: "gainsIcon", icon: "acceleration", target: { self: true } }],
          },
          effects: [],
        },
      },
    };
    expect(schemePanel(state, id, deps, false).icons).toEqual([
      { icon: "hazard", count: 1 },
      { icon: "acceleration", count: 1 },
    ]);
    // The main scheme shows none here, so it carries no list at all.
    expect(schemePanel(state, state.mainScheme.instanceId, deps, true).icons).toBeUndefined();
  });
});
