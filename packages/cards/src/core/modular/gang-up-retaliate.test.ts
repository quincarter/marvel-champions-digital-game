/**
 * Retaliate against Gang-Up (01189, "When Revealed (Hero): The villain and each minion engaged with you attacks you.")
 * waits until the card has finished being revealed. Retaliate is a forced response (RRG 1.8 "Retaliate X", p. 38), and
 * "Responses (both forced and non-forced) to any step of the revealing of an encounter card are not resolved until after
 * all steps of the reveal process have been completed" (RRG 1.8 "Reveal", p. 38; the owner, 2027-01-01, issue #1827).
 * The first player chooses which attacker he strikes first (RRG 1.8 "Forced", p. 20).
 */
import type { GameEvent, GameState, InstanceId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import {
  endTurn,
  firstLegal,
  identityOf,
  inst,
  P1,
  patchInstance,
  run,
  stackEncounterDeck,
  startCoreGame,
  toHero,
} from "../../testing/harness.js";
import { driveEvents, driveEventsPicking, encounterCardInVillainArea, withDamage } from "../../testing/staging.js";
import { CORE_DEPS } from "../index.js";
import { coreScenario } from "../setup.js";

const GANG_UP = "01189";
const HYDRA_MERCENARY = "01101"; // ATK 1, 3 hit points
const ADVANCE = "01186";

/** Black Panther (Retaliate 1) in hero form, a Hydra Mercenary engaged with him, Gang-Up the card he is dealt. */
function table(): { readonly state: GameState; readonly minion: InstanceId } {
  const opened = startCoreGame(
    coreScenario("rhino", { players: [{ starterDeckId: "core-black-panther-protection" }], seed: 21 }),
  );
  const placed = encounterCardInVillainArea(run(opened, toHero()), HYDRA_MERCENARY);
  const engaged = patchInstance(
    {
      ...placed.state,
      villainArea: placed.state.villainArea.filter((id) => id !== placed.id),
      players: placed.state.players.map((p) => ({ ...p, playArea: [...p.playArea, placed.id] })),
    },
    placed.id,
    { engagedWith: P1, controllerId: null },
  );
  // Rhino's boost card for his activation, the card dealt, then his boost card for Gang-Up's attack.
  return { state: stackEncounterDeck(engaged, ADVANCE, GANG_UP, ADVANCE), minion: placed.id };
}

/** What happened from Gang-Up being revealed on, by attack and by retaliate damage. */
function duringGangUp(events: readonly GameEvent[], state: GameState) {
  const from = events.findIndex(
    (e) => e.type === "encounterCardRevealed" && state.instances[e.instanceId]?.cardId === GANG_UP,
  );
  expect(from).toBeGreaterThan(-1);
  return events.slice(from).flatMap((e) => {
    if (e.type === "triggerEvent" && e.phase === "resolved" && e.event.kind === "characterAttacked")
      return [`attack ${e.event.attackerInstanceId}`];
    return e.type === "damageDealt" && e.retaliate ? [`retaliate ${e.targetInstanceId}`] : [];
  });
}

describe("Gang-Up against a character with retaliate (#1827)", () => {
  it("both attacks resolve first, then he retaliates against each attacker; both survive, so nobody is asked", () => {
    const { state: start, minion } = table();
    const unasked = (at: GameState): readonly string[] => {
      expect(at.pendingChoice!.prompt.kind).not.toBe("orderKeywords");
      return firstLegal(at);
    };
    const { state, events } = driveEventsPicking(CORE_DEPS, start, unasked, endTurn());
    const villain = start.activeVillainId!;
    expect(duringGangUp(events, state)).toEqual([
      `attack ${villain}`,
      `attack ${minion}`,
      `retaliate ${villain}`,
      `retaliate ${minion}`,
    ]);
    // One each in the villain phase's own activations, one each for Gang-Up.
    expect(inst(state, villain).damage).toBe(2);
    expect(inst(state, minion).damage).toBe(2);
  });

  it("the first player may have him strike the minion first, when that could defeat it", () => {
    const { state: whole, minion } = table();
    // 3 hit points: the villain phase's own attack costs it the second.
    const start = withDamage(whole, minion, 1);
    let asked = 0;
    const minionFirst = (state: GameState): readonly string[] => {
      const choice = state.pendingChoice!;
      if (choice.prompt.kind !== "orderKeywords") return firstLegal(state);
      asked += 1;
      return choice.options.map((o) => o.optionId).reverse();
    };
    const { state, events } = driveEventsPicking(CORE_DEPS, start, minionFirst, endTurn());
    expect(asked).toBe(1);
    expect(duringGangUp(events, state).slice(2)).toEqual([
      `retaliate ${minion}`,
      `retaliate ${start.activeVillainId!}`,
    ]);
  });

  it("defeated before the card is finished, he never retaliates", () => {
    const { state: start, minion } = table();
    const once = driveEvents(CORE_DEPS, start, endTurn()).state;
    // Left with exactly what Gang-Up's last attack takes.
    const spent = inst(once, identityOf(once)).damage;
    const hitPoints = 11;
    const { state, events } = driveEvents(
      CORE_DEPS,
      withDamage(start, identityOf(start), hitPoints - spent),
      endTurn(),
    );
    expect(state.outcome?.result).toBe("loss");
    expect(duringGangUp(events, state).filter((line) => line.startsWith("retaliate"))).toEqual([]);
    expect(inst(state, minion).damage).toBe(1);
  });
});
