import type { CardId } from "@mc/content";
import { cardOf, type GameState, type InstanceId } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { CARDS_BY_ID, POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { startStatStarsGame } from "../store/dev-stat-stars-game.js";
import { SessionStore } from "../store/session-store.js";
import { characterPanel } from "./board-model.js";
import { consequentialMarks, retaliateBadge } from "./combat-badges.js";

describe("combat badges", () => {
  test("Retaliate is worded short for a card and long for a panel, and absent at 0", () => {
    expect(retaliateBadge({ retaliate: 1 }, true)).toBe("R1");
    expect(retaliateBadge({ retaliate: 2 }, false)).toBe("Retaliate 2");
    expect(retaliateBadge({}, true)).toBeNull();
    expect(retaliateBadge({ retaliate: 0 }, false)).toBeNull();
  });

  test("an ally's stats are each marked, 0 included; a stat it does not have is not", () => {
    expect(consequentialMarks({})).toEqual([]);
    expect(consequentialMarks({ consequential: { attack: 1, thwart: 0 } })).toEqual([
      { stat: "ATK", value: 1 },
      { stat: "THW", value: 0 },
    ]);
    expect(consequentialMarks({ consequential: { thwart: 0 } })).toEqual([{ stat: "THW", value: 0 }]);
    expect(consequentialMarks({ consequential: { attack: 2, thwart: 1 } })).toEqual([
      { stat: "ATK", value: 2 },
      { stat: "THW", value: 1 },
    ]);
  });

  test.each([
    // Black Cat: attacking costs her nothing, thwarting 1. Hulk prints a dash for THW, so it is not called free.
    ["black-cat", { attack: 0, thwart: 1 }],
    ["hulk", { attack: 1 }],
  ] as const)("an ally's panel reports a 0 only for a stat it has: %s", async (ally, expected) => {
    const store = new SessionStore(new LocalEngineHost());
    const id = await startStatStarsGame(store, ally);
    expect(characterPanel(store.state.game!, id!, POOL_DEPS).consequential).toEqual(expected);
  });

  test("a thwart that costs nothing is not marked free while an assault scheme is in play", async () => {
    const store = new SessionStore(new LocalEngineHost());
    const id = (await startStatStarsGame(store, "black-cat"))!;
    const base = store.state.game!;
    const ally = cardOf(base, id)!;
    // Black Cat with her two costs swapped: thwarting is the free one.
    const swapped = { ...ally, consequentialDamage: { attack: 1, thwart: 0 } } as typeof ally;
    const free: GameState = { ...base, cardPool: { ...base.cardPool, [ally.id]: swapped } };
    expect(characterPanel(free, id, POOL_DEPS).consequential).toEqual({ attack: 1, thwart: 0 });
    const mainId = base.mainScheme.instanceId;
    const main = cardOf(base, mainId)!;
    const assault = { ...main, stages: undefined, type: "side_scheme", keywords: [{ name: "assault" }] };
    const sideId = "assault-scheme" as InstanceId;
    const sideCard = "assault-scheme-card" as CardId;
    const withAssault: GameState = {
      ...free,
      cardPool: { ...free.cardPool, [sideCard]: { ...assault, id: sideCard } as unknown as typeof main },
      instances: { ...free.instances, [sideId]: { ...free.instances[mainId]!, instanceId: sideId, cardId: sideCard } },
      villainArea: [...free.villainArea, sideId],
    };
    expect(characterPanel(withAssault, id, POOL_DEPS).consequential).toEqual({ attack: 1 });
  });

  test("Havok's attack is not marked free: his own forced interrupt can make it cost him", async () => {
    const store = new SessionStore(new LocalEngineHost());
    const id = (await startStatStarsGame(store, "black-cat"))!;
    const base = store.state.game!;
    const havok = CARDS_BY_ID.get("36014")!;
    const game: GameState = {
      ...base,
      cardPool: { ...base.cardPool, [havok.id]: havok },
      instances: { ...base.instances, [id]: { ...base.instances[id]!, cardId: havok.id } },
    };
    expect(characterPanel(game, id, POOL_DEPS).consequential?.attack).toBeUndefined();
  });

  test("the panel carries the engine's Retaliate total (Hurricane grants 1 to every character); no ally data on a hero", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await store.start({
      scenarioId: "sabretooth",
      difficulty: "standard",
      players: [{ starterDeckId: "storm-leadership" }],
      seed: 1,
    });
    for (let guard = 0; guard < 12 && store.state.legal?.actions.kind === "choice"; guard++) {
      const { choice } = store.state.legal.actions;
      await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((option) => option.optionId));
    }
    const game = store.state.game!;
    const mine = characterPanel(game, game.players[0]!.identity.instanceId, POOL_DEPS);
    expect(mine.retaliate).toBeGreaterThanOrEqual(1);
    expect(mine.consequential).toBeUndefined();
    const villain = characterPanel(game, game.villains[0]!.instanceId, POOL_DEPS);
    expect(villain.retaliate).toBeGreaterThanOrEqual(1);
  });
});
