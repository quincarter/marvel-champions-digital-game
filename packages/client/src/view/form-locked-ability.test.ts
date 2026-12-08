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
import { boardModel } from "./board-model.js";
import { flipWhen, formLockedAbility, formLockedLine, formLockedSentence } from "./form-locked-ability.js";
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
    expect(inspect?.status.message).toBe("Only in hero form: flip to your hero to use it.");
    expect(inspect?.status.message).not.toContain("16073b");
    expect(flipWhen(game, perspectiveId, false)).toBe("yourTurn");
  });

  test("in hero form the ability is usable, so nothing is locked", async () => {
    const store = await firstTurn("hero");
    const { game, perspectiveId, legal } = store.state;
    if (!game || !perspectiveId || !legal) throw new Error("no game");
    expect(game.players[0]!.identity.form).toBe("hero");
    const scheme = boardModel(game, perspectiveId, POOL_DEPS).mainScheme.instanceId;
    expect(formLockedAbility(game, legal.actions, perspectiveId, scheme)).toBeNull();
    // Having flipped this round, a player waits for the next one to flip again.
    expect(flipWhen(game, perspectiveId, true)).toBe("nextRound");
  });

  test("the alter-ego direction, and off the player's turn", () => {
    expect(formLockedSentence("alterEgo")).toBe("Only in alter-ego form: flip to your alter-ego to use it.");
    expect(formLockedSentence("hero", "yourTurn")).toBe("Only in hero form: flip to your hero on your turn to use it.");
    expect(formLockedSentence("hero", "nextRound")).toBe(
      "Only in hero form: you have changed form this round, so flip next round to use it.",
    );
    expect(formLockedLine("alterEgo", "spend 1")).toBe("Alter-ego form only: spend 1");
  });

  test("Spanish wording", () => {
    expect(t("refusal.needsHeroForm", undefined, "es")).toBe("Solo en forma de héroe: cambia a tu héroe para usarla.");
    expect(t("refusal.heroFormOnly", { what: "x" }, "es")).toBe("Solo en forma de héroe: x");
  });
});
