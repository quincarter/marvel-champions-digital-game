/** Issue #1655: what the client states a basic attack deals includes the additional damage the engine will add. */

import { describe, expect, test } from "vitest";
import { action, attacksDealAdditionalDamageUntil, CORE_DEPS, query, YOUR_IDENTITY } from "@mc/cards";
import { abilityId } from "@mc/content";
import { applyCommand, legalActions, preview, type EngineDeps, type GameState, type LegalAction } from "@mc/engine";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { attackSourceLabel, powerEntries, powerSources } from "./attacker-choice.js";
import { targetingPanelOf } from "./targeting-panel.js";

/** Captain Marvel's Rechannel replaced, for this test only, by a free "attacks deal 1 additional damage". */
const RECHANNEL = "01010a.rechannel";
const DEPS: EngineDeps = {
  ...CORE_DEPS,
  abilities: {
    ...CORE_DEPS.abilities,
    [abilityId(RECHANNEL)]: action(
      attacksDealAdditionalDamageUntil(1, { target: query("enemy"), attacker: YOUR_IDENTITY }, "endOfPhase"),
    ),
  },
};

async function captainMarvelTurn(): Promise<GameState> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "core-captain-marvel-leadership" }],
    seed: 4,
  });
  for (let step = 0; step < 12 && store.state.legal?.actions.kind === "choice"; step++) {
    const { choice } = store.state.legal.actions as {
      choice: { options: readonly { optionId: string }[]; minSelections: number };
    };
    await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((option) => option.optionId));
  }
  const legal = store.state.legal?.actions;
  if (legal?.kind === "turn") {
    const flip = legal.legal.find((entry) => entry.action.kind === "changeForm");
    if (flip) await store.dispatch(flip.example);
  }
  return store.state.game!;
}

const attackOf = (state: GameState): LegalAction => {
  const actions = legalActions(state, state.players[0]!.playerId, DEPS);
  const found = powerEntries(actions, "attack")[0];
  if (!found) throw new Error("expected a basic attack");
  return found;
};

describe("a basic attack with additional damage", () => {
  test("the picker states the addition and the total, and the target's preview deals it", async () => {
    const before = await captainMarvelTurn();
    const plain = powerSources(before, [attackOf(before)], "attack", DEPS)[0]!;
    expect(plain.stat).toBe("ATK 2");
    expect(plain.additional).toBeUndefined();

    const hero = before.players[0]!.identity.instanceId;
    const used = applyCommand(
      before,
      {
        type: "useAbility",
        playerId: before.players[0]!.playerId,
        cardInstanceId: hero,
        abilityId: abilityId(RECHANNEL),
        payment: [],
      } as never,
      DEPS,
    );
    if (!used.ok) throw new Error(used.error.message);
    const state = used.state;

    const entry = attackOf(state);
    const source = powerSources(state, [entry], "attack", DEPS)[0]!;
    expect(source.stat).toBe("ATK 2 + 1");
    expect(source.additional).toEqual({ stat: "2", amount: 1, total: "3" });

    expect(attackSourceLabel(state, DEPS, entry)).toBe("Captain Marvel — Attack 3 (2 ATK + 1 additional)");
    const panel = targetingPanelOf(
      state,
      entry,
      { label: "x", name: "x", instanceId: hero },
      (target) => ({ ...entry.example, targetInstanceId: target }) as never,
      DEPS,
    );
    const villain = state.villains[0]!.instanceId;
    const option = panel.options.find((candidate) => candidate.instanceId === villain)!;
    const hp = preview(before, { ...attackOf(before).example, targetInstanceId: villain } as never, DEPS);
    expect(hp.counters.length).toBeGreaterThan(0);
    const max = hp.counters.find((c) => c.instanceId === villain)!.before.remainingHitPoints!;
    expect(option.lines).toContain(`${max} HP → ${max - 3} HP`);
  });
});
