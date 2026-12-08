/**
 * Issue #1339: The Grand Collection's Hero Action ("discard 1 card from The Collection") as an alter-ego. The engine
 * refuses it for form, and the table used to show nothing on the scheme and the engine's log sentence in Inspect
 * ("16073b.the-grand-collection-action requires hero form"), so the ability read as broken.
 */
import { describe, expect, test } from "vitest";
import type { SessionConfig } from "../engine/host.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { POOL_DEPS } from "../content/pool.js";
import { t } from "../i18n/translate.js";
import { legalActions, type GameState } from "@mc/engine";
import { boardModel } from "./board-model.js";
import { formLockedAbility, formLockedLine, formLockedSentence } from "./form-locked-ability.js";
import { inspectModel } from "./inspect-model.js";

const MUSEUM: SessionConfig = {
  scenarioId: "infiltrate-the-museum",
  difficulty: "standard",
  players: [{ starterDeckId: "groot-protection" }],
  seed: 2026,
};

/** Past setup's prompts into the first turn, in alter-ego form (or hero, flipping once). */
async function firstTurn(form: "hero" | "alterEgo"): Promise<SessionStore> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start(MUSEUM);
  for (let step = 0; step < 40; step++) {
    const legal = store.state.legal;
    if (!legal || legal.actions.kind !== "choice") break;
    const { choice } = legal.actions;
    await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o) => o.optionId));
  }
  const me = store.state.game?.players.find((player) => player.playerId === store.state.perspectiveId);
  if (me && me.identity.form !== form && store.state.legal?.actions.kind === "turn") {
    const flip = store.state.legal.actions.legal.find((entry) => entry.action.kind === "changeForm");
    if (flip) await store.dispatch(flip.example);
  }
  return store;
}

describe("an ability the player's form rules out (#1339)", () => {
  test("The Grand Collection as an alter-ego: locked for hero form, worded without the ability's id", async () => {
    const store = await firstTurn("alterEgo");
    const { game, perspectiveId, legal } = store.state;
    if (!game || !perspectiveId || !legal) throw new Error("no game");
    expect(game.players[0]!.identity.form).toBe("alterEgo");
    const scheme = boardModel(game, perspectiveId, POOL_DEPS).mainScheme.instanceId;

    const locked = formLockedAbility(game, legal.actions, perspectiveId, scheme);
    expect(locked).toEqual({ abilityId: expect.stringContaining("the-grand-collection-action"), needs: "hero" });
    expect(formLockedLine("hero", "exhaust your identity or spend 2")).toBe(
      "Hero form only: exhaust your identity or spend 2",
    );

    const inspect = inspectModel(game, scheme, legal.actions, perspectiveId, POOL_DEPS);
    expect(inspect?.status.playable).toBe(false);
    expect(inspect?.status.message).toBe("Only usable in hero form. You are in alter-ego form.");
    expect(inspect?.status.message).not.toContain("16073b");
  });

  test("in hero form the ability is usable, so nothing is locked", async () => {
    const store = await firstTurn("hero");
    const { game, perspectiveId, legal } = store.state;
    if (!game || !perspectiveId || !legal) throw new Error("no game");
    expect(game.players[0]!.identity.form).toBe("hero");
    const scheme = boardModel(game, perspectiveId, POOL_DEPS).mainScheme.instanceId;
    expect(formLockedAbility(game, legal.actions, perspectiveId, scheme)).toBeNull();
  });

  // Codex review on PR 1345: the engine checks form before the once-per-round limit, so after using the action and
  // being an alter-ego again, `wrong_form` is not the only obstacle. Inspect names the form only, never "flip to use it".
  test("used this round, then an alter-ego: Inspect names the form without promising a flip enables it", async () => {
    const store = await firstTurn("hero");
    const scheme = boardModel(store.state.game!, store.state.perspectiveId!, POOL_DEPS).mainScheme.instanceId;
    const use =
      store.state.legal!.actions.kind === "turn"
        ? store.state.legal!.actions.legal.find(
            (entry) => entry.action.kind === "useAbility" && entry.action.instanceId === scheme,
          )
        : undefined;
    if (!use) throw new Error("The Grand Collection's action is not offered in hero form");
    await store.dispatch(use.example);
    for (let guard = 0; guard < 10 && store.state.legal?.actions.kind === "choice"; guard++) {
      const { choice } = store.state.legal.actions;
      await store.resolveChoice(choice.options.slice(0, Math.max(1, choice.minSelections)).map((o) => o.optionId));
    }
    const { game, perspectiveId } = store.state;
    if (!game || !perspectiveId) throw new Error("no game");
    // The same round as an alter-ego (a form change already spent), with a card back in The Collection so the action has
    // a target: what the engine and Inspect make of the action now.
    const me = game.players.find((player) => player.playerId === perspectiveId)!;
    const [area] = Object.keys(game.scenarioAreas ?? {});
    const back = me.discard.at(-1);
    if (!area || !back) throw new Error("no collection or no discarded card");
    const alterEgo: GameState = {
      ...game,
      scenarioAreas: { ...game.scenarioAreas, [area]: [...(game.scenarioAreas?.[area] ?? []), back] },
      players: game.players.map((player) =>
        player.playerId === perspectiveId
          ? { ...player, discard: player.discard.slice(0, -1), identity: { ...player.identity, form: "alterEgo" } }
          : player,
      ),
    };
    const legal = legalActions(alterEgo, perspectiveId, POOL_DEPS);
    // The engine refuses it for form, though its once-per-round limit is spent too: form is checked first.
    const refused =
      legal.kind === "turn"
        ? legal.illegal.find((entry) => entry.action.kind === "useAbility" && entry.action.instanceId === scheme)
        : undefined;
    expect(refused?.reason).toBe("wrong_form");
    const inspect = inspectModel(alterEgo, scheme, legal, perspectiveId, POOL_DEPS);
    expect(inspect?.status.playable).toBe(false);
    expect(inspect?.status.message).toBe("Only usable in hero form. You are in alter-ego form.");
    expect(inspect?.status.message).not.toMatch(/flip/i);
  });

  test("the alter-ego direction", () => {
    expect(formLockedSentence("alterEgo")).toBe("Only usable in alter-ego form. You are in hero form.");
    expect(formLockedLine("alterEgo", "spend 1")).toBe("Alter-ego form only: spend 1");
  });

  test("Spanish wording", () => {
    expect(t("refusal.needsHeroForm", undefined, "es")).toBe(
      "Solo se puede usar en forma de héroe. Estás en forma de alter ego.",
    );
    expect(t("refusal.heroFormOnly", { what: "x" }, "es")).toBe("Solo en forma de héroe: x");
  });
});
