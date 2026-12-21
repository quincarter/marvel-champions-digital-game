/**
 * Issue #1608's dev game (`dev-titanium-exoskeleton-game.ts`) still plays forward to Titanium Exoskeleton (40091)
 * attached to a stunned and confused enemy, with its Hero Action legal on both status branches, and the cost-choice bar
 * names each branch by the status card it removes. The e2e spec that drives it is a local gate, so this is what
 * catches an engine or content change that breaks the game.
 */
import { describe, expect, test } from "vitest";
import { LocalEngineHost } from "../engine/local-host.js";
import { POOL_DEPS } from "../content/pool.js";
import { inLanguage } from "../i18n/translate.js";
import { costChoicePromptFor } from "../view/cost-choice-model.js";
import {
  startTitaniumExoskeletonDevGame,
  titaniumExoskeletonOf,
  TITANIUM_EXOSKELETON_ACTION,
} from "./dev-titanium-exoskeleton-game.js";
import { SessionStore } from "./session-store.js";

describe("the #1608 Titanium Exoskeleton dev game", () => {
  test("stops with the Hero Action offering each status branch, each named for what it removes", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await startTitaniumExoskeletonDevGame(store);
    const game = store.state.game!;
    const titanium = titaniumExoskeletonOf(store)!;
    const host = game.instances[game.instances[titanium]!.attachedTo!]!;
    expect(host.statuses.stunned).toBeGreaterThan(0);
    expect(host.statuses.confused).toBeGreaterThan(0);
    const legal = store.state.legal!.actions;
    if (legal.kind !== "turn") throw new Error("expected the player's turn");
    const use = legal.legal.find(
      (entry) =>
        entry.action.kind === "useAbility" &&
        entry.action.instanceId === titanium &&
        entry.action.abilityId === TITANIUM_EXOSKELETON_ACTION,
    );
    expect(use?.costBranches).toEqual(expect.arrayContaining([1, 2]));
    const name = game.cardPool[host.cardId as string]!.name;
    const labels = (lang: "en" | "es") =>
      inLanguage(lang, () => {
        const prompt = costChoicePromptFor(game, POOL_DEPS, use!);
        return prompt?.kind === "branch" ? prompt.options.map((option) => option.label) : [];
      });
    expect(labels("en")).toEqual(
      expect.arrayContaining([`remove confused from ${name}`, `remove stunned from ${name}`]),
    );
    expect(labels("es")).toEqual(expect.arrayContaining([`quita Confundido de ${name}`, `quita Aturdido de ${name}`]));
  });
});
