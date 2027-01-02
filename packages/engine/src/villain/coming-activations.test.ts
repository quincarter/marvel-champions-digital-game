/** What ending the turn brings: RRG 1.8 "Villain Phase" (p. 47) step 2, "Stunned" and "Confused" (pp. 41, 14). */

import { describe, expect, it } from "vitest";
import { DEFAULT_DEPS } from "../abilities.js";
import { mustInstance, mustPlayer } from "../query.js";
import type { StatusName } from "../spec.js";
import type { GameState } from "../state.js";
import type { InstanceId } from "../ids.js";
import { depsOf, stubAbility } from "../testing/abilities.js";
import { stubMinion } from "../testing/fixtures.js";
import { copiesOf, gameAtFirstTurn, minionEngagedWith, P1, P2 } from "../testing/wave3.js";
import { comingActivations, comingActivationStat } from "./coming-activations.js";

const GOON = stubMinion({ id: "goon", atk: 1, sch: 1, hp: 3 });
const PLOTTER = stubMinion({ id: "plotter", atk: null, sch: 2, hp: 3 });

const inForm = (state: GameState, form: "hero" | "alterEgo"): GameState => ({
  ...state,
  players: state.players.map((p) => (p.playerId === P1 ? { ...p, identity: { ...p.identity, form } } : p)),
});
const withStatus = (state: GameState, id: InstanceId, status: StatusName): GameState => {
  const instance = mustInstance(state, id);
  return {
    ...state,
    instances: { ...state.instances, [id]: { ...instance, statuses: { ...instance.statuses, [status]: 1 } } },
  };
};

function table() {
  const base = gameAtFirstTurn({
    cards: [GOON, PLOTTER],
    deps: DEFAULT_DEPS,
    players: 2,
    encounter: [...copiesOf(GOON.id, 5), ...copiesOf(PLOTTER.id, 5)],
  });
  const goon = minionEngagedWith(base, GOON.id);
  const plotter = minionEngagedWith(goon.state, PLOTTER.id);
  const theirs = minionEngagedWith(plotter.state, GOON.id, P2);
  return { state: theirs.state, villain: base.activeVillainId, goon: goon.id, plotter: plotter.id };
}

describe("comingActivations", () => {
  it("counts the villain and the player's own minions, attacks in hero form and schemes in alter-ego form", () => {
    const { state, villain, goon, plotter } = table();
    // A dash for ATK makes no attack; the other player's minion activates against them.
    expect(comingActivations(inForm(state, "hero"), DEFAULT_DEPS, P1)).toEqual({
      activation: "attack",
      enemyIds: [villain, goon],
    });
    expect(comingActivations(inForm(state, "alterEgo"), DEFAULT_DEPS, P1)).toEqual({
      activation: "scheme",
      enemyIds: [villain, goon, plotter],
    });
  });

  it("leaves out an enemy whose status card is spent instead, and only for the activation it cancels", () => {
    const { state, villain, goon } = table();
    const stunned = withStatus(inForm(state, "hero"), villain, "stunned");
    expect(comingActivations(stunned, DEFAULT_DEPS, P1)?.enemyIds).toEqual([goon]);
    const confused = withStatus(inForm(state, "hero"), villain, "confused");
    expect(comingActivations(confused, DEFAULT_DEPS, P1)?.enemyIds).toEqual([villain, goon]);
  });

  it("says nothing when the villain phase is skipped or the player is out", () => {
    const { state } = table();
    expect(comingActivations({ ...state, villainPhasesToSkip: 1 }, DEFAULT_DEPS, P1)).toBeNull();
    expect(comingActivations({ ...state, villainPhasesReplacedByPlayerPhase: 1 }, DEFAULT_DEPS, P1)).toBeNull();
    const seat = mustPlayer(state, P1);
    const out = { ...state, players: state.players.map((p) => (p === seat ? { ...p, eliminated: true } : p)) };
    expect(comingActivations(out, DEFAULT_DEPS, P1)).toBeNull();
  });

  it("spends the villain's stun on the first player it would attack, not on every player", () => {
    const { state, villain } = table();
    const theirs = state.players.find((p) => p.playerId === P2)!.playArea.filter((id) => id !== villain);
    const both = (first: "hero" | "alterEgo"): GameState => {
      const formed = withStatus(inForm(state, first), villain, "stunned");
      return {
        ...formed,
        players: formed.players.map((p) =>
          p.playerId === P2 ? { ...p, identity: { ...p.identity, form: "hero" as const } } : p,
        ),
      };
    };
    expect(comingActivations(both("hero"), DEFAULT_DEPS, P1)?.enemyIds).not.toContain(villain);
    expect(comingActivations(both("hero"), DEFAULT_DEPS, P2)?.enemyIds).toEqual([villain, ...theirs]);
    // It schemes against the first player, so the stun is still there for the second.
    expect(comingActivations(both("alterEgo"), DEFAULT_DEPS, P2)?.enemyIds).toEqual(theirs);
  });

  it("gives the ATK or SCH with the enemy's weakened or empowered card, the villain's for its first activation only", () => {
    const { state, villain, goon, plotter } = table();
    const stat = (on: GameState, id: InstanceId, player: typeof P1, activation: "attack" | "scheme") =>
      comingActivationStat(on, DEFAULT_DEPS, id, player, activation);
    const plain = stat(state, villain, P1, "attack");
    const held = withStatus(withStatus(inForm(state, "hero"), villain, "empowered"), goon, "empowered");
    expect([P1, P2].map((player) => stat(held, villain, player, "attack"))).toEqual([plain + 1, plain]);
    expect([stat(state, goon, P1, "attack"), stat(held, goon, P1, "attack")]).toEqual([1, 2]);
    // Stunned, it does not attack the first player, so its card is still there for the second.
    expect(stat(withStatus(held, villain, "stunned"), villain, P2, "attack")).toBe(plain + 1);
    const weak = withStatus(withStatus(state, goon, "weakened"), plotter, "empowered");
    expect([stat(weak, goon, P1, "scheme"), stat(weak, plotter, P1, "scheme")]).toEqual([0, 3]);
    // A dash for ATK makes no attack.
    expect(stat(weak, plotter, P1, "attack")).toBe(0);
  });

  it("says nothing where the table cannot tell: a card that answers an activation, or no villain in play", () => {
    const answers = stubAbility("sentry.answers", {
      trigger: { kind: "interrupt", forced: true, on: { on: "enemyActivating", selfIs: "target" } },
      effects: [{ kind: "cancelTriggeringEvent" }],
    });
    const deps = depsOf(answers);
    const sentry = stubMinion({ id: "sentry", atk: 1, sch: 1, hp: 3, abilities: [answers.ref] });
    const base = gameAtFirstTurn({ cards: [sentry], deps, encounter: copiesOf(sentry.id, 30) });
    expect(comingActivations(base, deps, P1)?.enemyIds).toEqual([base.activeVillainId]);
    expect(comingActivations(minionEngagedWith(base, sentry.id).state, deps, P1)).toBeNull();
    const beaten = { ...base, villains: base.villains.map((villain) => ({ ...villain, defeated: true })) };
    expect(comingActivations(beaten, deps, P1)).toBeNull();
  });
});
