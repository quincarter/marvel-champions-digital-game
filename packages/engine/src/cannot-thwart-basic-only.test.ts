/**
 * `RuleSpec cannotThwart.basicOnly` (issue #1174): "Attached character cannot use basic powers" (Bound, community pack
 * `alicia-masters-est`), its thwart half. Only the attached character's basic thwart is stopped; a "(thwart)" ability
 * the same character uses still thwarts. Synthetic cards.
 *
 * Sources: RRG 1.8 "Basic Power" (pp. 10–11): the basic thwart is the character's own power, not a card ability's;
 * "'Cannot'" (p. 11); the same reading as `cannotAttack.basicOnly` (cannot-attack-basic-only.test.ts).
 */

import { describe, expect, it } from "vitest";
import type { EngineDeps } from "./abilities.js";
import type { Command } from "./commands.js";
import { applyCommand, replay, startSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { legalActions } from "./legal.js";
import { mustInstance, mustPlayer } from "./query.js";
import { cannotThwart } from "./rules.js";
import type { EffectSpec } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubSupport, stubUpgrade } from "./testing/fixtures.js";
import { defaultPick } from "./testing/scenario.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

/** "Attached character cannot use basic powers": the thwart half. */
const BOUND_RULE = stubAbility("bound.constant", {
  trigger: { kind: "constant", rules: [{ kind: "cannotThwart", thwarter: { hostOfSelf: true }, basicOnly: true }] },
  effects: [],
});
const BOUND = stubUpgrade({ id: "bound", cost: 0, abilities: [BOUND_RULE.ref] });
/** "Action (thwart): Remove 2 threat from a scheme." A thwart by the identity through a card's ability. */
const PROBE_ACTION = stubAbility("probe.action", {
  trigger: { kind: "action" },
  label: ["thwart"],
  effects: [
    { kind: "chooseTarget", slot: "scheme", query: { categories: ["scheme"] }, chooser: { kind: "controller" } },
    { kind: "thwart", target: { kind: "slot", slot: "scheme" }, amount: { kind: "const", value: 2 } },
  ] as EffectSpec[],
});
const PROBE = stubSupport({ id: "probe", cost: 0, abilities: [PROBE_ACTION.ref] });
const SIDEKICK = stubAlly({ id: "sidekick", cost: 0, atk: 1, thw: 1, hp: 3 });

const deps: EngineDeps = depsOf(BOUND_RULE, PROBE_ACTION);

/** P1 in hero form with the main scheme at 8, an ally and the thwart support in play, and Bound on the hero. */
function table(bound = true) {
  const start = gameAtFirstTurn({ cards: [BOUND, PROBE, SIDEKICK], deps, deck: [BOUND.id, PROBE.id, SIDEKICK.id] });
  const main = start.mainScheme.instanceId;
  const heroes: GameState = {
    ...start,
    players: start.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" as const } })),
    instances: { ...start.instances, [main]: { ...mustInstance(start, main), threat: 8 } },
  };
  const hero = mustPlayer(heroes, P1).identity.instanceId;
  const sidekick = playerCardIntoPlay(heroes, SIDEKICK.id);
  const probe = playerCardIntoPlay(sidekick.state, PROBE.id);
  const put = playerCardIntoPlay(probe.state, BOUND.id);
  const state: GameState = bound
    ? {
        ...put.state,
        instances: {
          ...put.state.instances,
          [put.id]: { ...mustInstance(put.state, put.id), attachedTo: hero },
          [hero]: {
            ...mustInstance(put.state, hero),
            attachments: [...mustInstance(put.state, hero).attachments, put.id],
          },
        },
      }
    : probe.state;
  return { state, hero, main, sidekick: sidekick.id, probe: probe.id };
}

const basicThwart = (thwarter: InstanceId, scheme: InstanceId): Command => ({
  type: "basicThwart",
  playerId: P1,
  thwarterInstanceId: thwarter,
  schemeInstanceId: scheme,
});
const basicThwartOf = (state: GameState, thwarter: InstanceId) => {
  const actions = legalActions(state, P1, deps);
  if (actions.kind !== "turn") throw new Error(`not P1's turn: ${actions.kind}`);
  const is = (entry: (typeof actions.legal)[number] | (typeof actions.illegal)[number]) =>
    entry.action.kind === "basicThwart" && entry.action.instanceId === thwarter;
  return { legal: actions.legal.find(is), illegal: actions.illegal.find(is) };
};

describe('`cannotThwart.basicOnly`: "attached character cannot use basic powers"', () => {
  it("without the attachment the hero's basic thwart is offered", () => {
    const t = table(false);
    expect(basicThwartOf(t.state, t.hero).legal?.targets).toContain(t.main);
  });

  it("the attached hero's basic thwart is neither offered nor accepted", () => {
    const t = table();
    expect(basicThwartOf(t.state, t.hero).legal).toBeUndefined();
    const refused = applyCommand(t.state, basicThwart(t.hero, t.main), deps);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.error.code).toBe("no_valid_target");
    expect(cannotThwart(t.state, deps, P1, t.main, t.hero, true)).toBe(true);
    // Asked of a thwart that is not basic, the rule does not bind.
    expect(cannotThwart(t.state, deps, P1, t.main, t.hero)).toBe(false);
  });

  it("an ally the same player controls still makes its basic thwart", () => {
    const t = table();
    expect(basicThwartOf(t.state, t.sidekick).legal?.targets).toContain(t.main);
    const { session } = driveSession(startSession(t.state), deps, [basicThwart(t.sidekick, t.main)]);
    expect(mustInstance(session.state, t.main).threat).toBe(7);
  });

  it('a "(thwart)" ability the attached hero uses still removes threat, and replays', () => {
    const t = table();
    const actions = legalActions(t.state, P1, deps);
    if (actions.kind !== "turn") throw new Error("not P1's turn");
    expect(actions.legal.some((a) => a.action.kind === "useAbility" && a.action.instanceId === t.probe)).toBe(true);
    const use: Command = {
      type: "useAbility",
      playerId: P1,
      cardInstanceId: t.probe,
      abilityId: PROBE_ACTION.ref.id,
      payment: [],
    };
    const pick = (s: GameState): readonly string[] =>
      s.pendingChoice?.options.some((o) => o.optionId === t.main) ? [t.main] : defaultPick(s);
    const { session } = driveSession(startSession(t.state), deps, [use], pick);
    expect(mustInstance(session.state, t.main).threat).toBe(6);
    const replayed = replay(session.log, deps);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(session.state);
  });
});
