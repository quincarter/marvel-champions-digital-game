/**
 * Review of #1172 (mods #101): a cost pick sized by the X paid for an event printed with cost X, Radiate's Action
 * (community pack `human-torch-dh`, `x.human-torch-dh.09`): "Remove all flame counters from X enemies → change your
 * form, then heal 1 damage for each flame counter removed this way (to a maximum of 5)." A synthetic card of that shape:
 * the event costs X, its cost chooses exactly X enemies (`InPlayCostPick.count` = var `x`), each gives up every flame
 * counter, and the effects change form and heal the total, capped at 5.
 *
 * Sources: RRG 1.8 "Non-Numerical Variable" (p. 30): X is the value paid; "Initiating Abilities" (p. 24): the cost is
 * determined (step 3) with X known, before anything is paid (step 5); "Cost" (p. 13): paid in full or not at all.
 */

import { describe, expect, it } from "vitest";
import type { Command, CostChoices } from "./commands.js";
import { applyCommand, replay, startSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { legalActions, tryPayment } from "./legal.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { GameState } from "./state.js";
import { radiateGame as table, RADIATE_DEPS as deps } from "./testing/counted-pick-cost.js";
import { driveSession } from "./testing/drive.js";
import { P1 } from "./testing/wave3.js";

const play = (card: InstanceId, payers: readonly InstanceId[], x: number, flamed: readonly InstanceId[]): Command => ({
  type: "playCard",
  playerId: P1,
  cardInstanceId: card,
  payment: payers.map((fromHand) => ({ fromHand })),
  attachToInstanceId: null,
  costChoices: { flamed } satisfies CostChoices,
  x,
});

function run(state: GameState, command: Command): GameState {
  const driven = driveSession(startSession(state), deps, [command]);
  const replayed = replay(driven.session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(driven.session.state);
  return driven.session.state;
}

const flames = (state: GameState, id: InstanceId) => mustInstance(state, id).counters.flame ?? 0;
const damage = (state: GameState, id: InstanceId) => mustInstance(state, id).damage;
const form = (state: GameState) => mustPlayer(state, P1).identity.form;

describe("Radiate's Action: 'remove all flame counters from X enemies →' chooses exactly the X paid", () => {
  it("X = 1, one enemy: its counters go, form changes, heals that many", () => {
    const t = table();
    const before = form(t.state);
    const state = run(t.state, play(t.radiate, [t.energy[0]], 1, [t.brute]));
    expect(flames(state, t.brute)).toBe(0);
    expect(flames(state, t.goon)).toBe(4);
    expect(form(state)).not.toBe(before);
    expect(damage(state, t.hero)).toBe(8 - 3);
  });

  it("X = 2, two enemies: every counter goes (7), and the heal stops at 5", () => {
    const t = table();
    const state = run(t.state, play(t.radiate, [...t.energy], 2, [t.goon, t.brute]));
    expect(flames(state, t.goon)).toBe(0);
    expect(flames(state, t.brute)).toBe(0);
    expect(damage(state, t.hero)).toBe(8 - 5);
  });

  it("too many or too few enemies for the X paid are refused, and nothing is spent", () => {
    const t = table();
    for (const command of [
      play(t.radiate, [t.energy[0]], 1, [t.goon, t.brute]),
      play(t.radiate, [...t.energy], 2, [t.brute]),
    ]) {
      const result = applyCommand(t.state, command, deps);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("invalid_choice");
    }
    expect(mustPlayer(t.state, P1).hand).toContain(t.radiate);
  });

  it("X = 2 with only one enemy holding a counter cannot be paid; X = 1 still can", () => {
    const t = table([0, 3]);
    expect(applyCommand(t.state, play(t.radiate, [...t.energy], 2, [t.goon, t.brute]), deps).ok).toBe(false);
    expect(applyCommand(t.state, play(t.radiate, [t.energy[0]], 1, [t.brute]), deps).ok).toBe(true);
  });

  it("legalActions offers the play at its least X with one enemy picked, and not while no enemy holds a counter", () => {
    const offered = (state: GameState, card: InstanceId) => {
      const legal = legalActions(state, P1, deps);
      if (legal.kind !== "turn") throw new Error(`not P1's turn: ${legal.kind}`);
      return legal.legal.find((a) => a.action.kind === "playCard" && a.action.instanceId === card);
    };
    const t = table([0, 3]);
    const entry = offered(t.state, t.radiate);
    expect(entry?.example).toMatchObject({ type: "playCard", x: 1, costChoices: { flamed: [t.brute] } });
    const none = table([0, 0]);
    expect(offered(none.state, none.radiate)).toBeUndefined();
  });

  it("the payment step prices X = 2 with the two picks (a client's path)", () => {
    const t = table();
    const action = { kind: "playCard" as const, instanceId: t.radiate };
    const options = { costChoices: { flamed: [t.goon, t.brute] }, x: 2 };
    const optionIds = t.energy.map((id) => `hand:${id}`);
    const attempt = tryPayment(t.state, P1, action, optionIds, options, deps);
    if (!attempt.ok) throw new Error(attempt.message);
    expect(attempt.command).toMatchObject({ x: 2, costChoices: { flamed: [t.goon, t.brute] } });
    expect(damage(run(t.state, attempt.command), t.hero)).toBe(8 - 5);
  });
});
