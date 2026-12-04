/**
 * Issue #1168: "Threat can only be removed from this scheme by Brainstorm's 'String Theory' ability." (Broad Theory,
 * Dangerous Theory, community pack `brainstorm-dh`) is `RuleSpec threatCannotBeRemoved` with `exceptAbility`, the id of
 * the one ability whose removals get through. Every other removal is stopped (RRG 1.8 "'Cannot'", p. 11): a basic
 * thwart, another ability on the same card, a "(thwart)" event and an encounter card's effect alike.
 *
 * Synthetic cards: P1 plays the theory (a player side scheme, 6 threat) whose rule excepts `lab.string-theory`, an
 * action on P1's support "lab" that also has a second, ordinary action. The other side scheme holds 6 threat.
 */

import { flat, type AnyCard, type PlayerSideSchemeCard } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps } from "./abilities.js";
import type { Command } from "./commands.js";
import { applyCommand, replay, startSession } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId, PlayerId } from "./ids.js";
import { legalActions } from "./legal.js";
import { mustInstance, mustPlayer } from "./query.js";
import { characterCannotRemoveThreat } from "./rules.js";
import type { EffectSpec, TargetRef } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility, type StubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubEvent, stubSideScheme, stubSupport, stubTreachery } from "./testing/fixtures.js";
import { defaultPick, giveCard } from "./testing/scenario.js";
import { copiesOf, encounterCardInVillainArea, gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const def = (definition: AbilityDefinition) => definition;
const n = (value: number) => ({ kind: "const", value }) as const;
const MAIN = { kind: "mainScheme" } as const;
const EACH_SIDE: TargetRef = { kind: "each", query: { categories: ["sideScheme"] } };
const THE_THEORY: TargetRef = { kind: "each", query: { categories: ["sideScheme"], name: "theory" } };
const CHOSEN: TargetRef = { kind: "slot", slot: "scheme" };
const CHOOSE_A_SIDE_SCHEME: EffectSpec = {
  kind: "chooseTarget",
  slot: "scheme",
  query: { categories: ["sideScheme"] },
  chooser: { kind: "controller" },
};
const SWEEP_EFFECT: EffectSpec = { kind: "removeThreat", target: EACH_SIDE, amount: n(1) };
const action = (id: string, effects: readonly EffectSpec[], labeled = false): StubAbility =>
  stubAbility(
    id,
    def({ trigger: { kind: "action" }, ...(labeled ? { label: ["thwart" as const] } : {}), effects: [...effects] }),
  );

/** The named ability: "Action: Remove 1 threat from each side scheme." */
const STRING_THEORY = action("lab.string-theory", [SWEEP_EFFECT]);
/** Another ability on the same card: "Action: Remove 1 threat from each side scheme." */
const LAB_OTHER = action("lab.other", [SWEEP_EFFECT]);
const LAB = stubSupport({ id: "lab", cost: 0, abilities: [STRING_THEORY.ref, LAB_OTHER.ref] });

/** "Threat can only be removed from this scheme by 'String Theory'." */
const THEORY_RULE = stubAbility("theory.constant", {
  trigger: {
    kind: "constant",
    rules: [{ kind: "threatCannotBeRemoved", target: { self: true }, exceptAbility: STRING_THEORY.ref.id }],
  },
  effects: [],
});
const THEORY: PlayerSideSchemeCard = {
  ...stubSupport({ id: "theory", cost: 0, abilities: [THEORY_RULE.ref] }),
  type: "player_side_scheme",
  startingThreat: flat(6),
};
const OTHER = stubSideScheme({ id: "other", startingThreat: 6 });
const FILLER = stubTreachery({ id: "filler", boostIcons: 0 });

/** An event: "Action (thwart): Remove 1 threat from a side scheme." */
const PROBE_ACTION = action(
  "probe.action",
  [CHOOSE_A_SIDE_SCHEME, { kind: "thwart", target: CHOSEN, amount: n(1) }],
  true,
);
const PROBE = stubEvent({ id: "probe", cost: 0, abilities: [PROBE_ACTION.ref] });
/** An event: "Remove 1 threat from each side scheme." */
const SWEEP_ACTION = action("sweep.action", [SWEEP_EFFECT]);
const SWEEP = stubEvent({ id: "sweep", cost: 0, abilities: [SWEEP_ACTION.ref] });

/** Variants of the named ability, for the "(thwart)", chosen-target and move shapes (each excepted in its own deps). */
const STRING_PROBE = action(
  "lab.string-theory",
  [CHOOSE_A_SIDE_SCHEME, { kind: "thwart", target: CHOSEN, amount: n(1) }],
  true,
);
const STRING_SHIFT = action("lab.string-theory", [{ kind: "moveThreat", from: THE_THEORY, to: MAIN, amount: n(2) }]);

const PLAYER_CARDS: readonly AnyCard[] = [THEORY, LAB, PROBE, SWEEP];
const depsWith = (named: StubAbility): EngineDeps => depsOf(THEORY_RULE, named, LAB_OTHER, PROBE_ACTION, SWEEP_ACTION);

interface Table {
  readonly state: GameState;
  readonly deps: EngineDeps;
  readonly theory: InstanceId;
  readonly other: InstanceId;
  readonly main: InstanceId;
  readonly lab: InstanceId;
}
interface Step {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

function run(deps: EngineDeps, state: GameState, ...commands: readonly Command[]): Step {
  const { session, events } = driveSession(startSession(state), deps, commands);
  const replayed = replay(session.log, deps);
  expect(replayed.ok && replayed.state).toEqual(session.state);
  return { state: session.state, events };
}
const playCommand = (player: PlayerId, id: InstanceId): Command => ({
  type: "playCard",
  playerId: player,
  cardInstanceId: id,
  payment: [],
  attachToInstanceId: null,
});
const use = (card: InstanceId, ability: StubAbility): Command => ({
  type: "useAbility",
  playerId: P1,
  cardInstanceId: card,
  abilityId: ability.ref.id as Extract<Command, { type: "useAbility" }>["abilityId"],
  payment: [],
});
const hero = (state: GameState) => mustPlayer(state, P1).identity.instanceId;
const threat = (state: GameState, id: InstanceId) => mustInstance(state, id).threat;
const blockedOn = (events: readonly GameEvent[], scheme: InstanceId) =>
  events.filter((e) => e.type === "threatRemovalBlocked" && e.schemeInstanceId === scheme);
const offered = (state: GameState): readonly InstanceId[] =>
  (state.pendingChoice?.options ?? []).flatMap((o) => (o.ref.kind === "card" ? [o.ref.instanceId] : []));

/** One hero at its first turn; P1 has played the theory (6) and controls the lab; the other side scheme holds 6. */
function start(named: StubAbility = STRING_THEORY): Table {
  const deps = depsWith(named);
  const base = gameAtFirstTurn({
    players: 1,
    cards: [...PLAYER_CARDS, OTHER, FILLER],
    deps,
    deck: PLAYER_CARDS.map((card) => card.id),
    encounter: [OTHER.id, ...copiesOf(FILLER.id, 30)],
  });
  const main = base.mainScheme.instanceId;
  const heroForm: GameState = {
    ...base,
    players: base.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" as const } })),
  };
  const given = giveCard(heroForm, P1, THEORY.id);
  const played = run(deps, given.state, playCommand(P1, given.id)).state;
  const other = encounterCardInVillainArea(played, OTHER.id, 6);
  const lab = playerCardIntoPlay(other.state, LAB.id, P1);
  return { state: lab.state, deps, theory: given.id, other: other.id, main, lab: lab.id };
}

describe("issue #1168: only the named ability removes threat from the scheme", () => {
  it("the named ability removes threat from it: 6 to 5 on both side schemes", () => {
    const { state, deps, theory, other, lab } = start();
    const after = run(deps, state, use(lab, STRING_THEORY));
    expect([threat(after.state, theory), threat(after.state, other)]).toEqual([5, 5]);
    expect(blockedOn(after.events, theory)).toEqual([]);
  });

  it("the identity's basic thwart is blocked: not a legal target, and the command is refused", () => {
    const { state, deps, theory, other } = start();
    expect(characterCannotRemoveThreat(state, deps, theory, hero(state))).toBe(true);
    const actions = legalActions(state, P1, deps);
    if (actions.kind !== "turn") throw new Error("not P1's turn");
    const thwart = actions.legal.find((a) => a.action.kind === "basicThwart" && a.action.instanceId === hero(state));
    expect(thwart?.targets).toContain(other);
    expect(thwart?.targets).not.toContain(theory);
    const command: Command = {
      type: "basicThwart",
      playerId: P1,
      thwarterInstanceId: hero(state),
      schemeInstanceId: theory,
    };
    expect(applyCommand(state, command, deps)).toMatchObject({ ok: false, error: { code: "no_valid_target" } });
  });

  it("another ability on the same card removes nothing from it", () => {
    const { state, deps, theory, other, lab } = start();
    const after = run(deps, state, use(lab, LAB_OTHER));
    expect([threat(after.state, theory), threat(after.state, other)]).toEqual([6, 5]);
    expect(blockedOn(after.events, theory)).toEqual([
      { type: "threatRemovalBlocked", schemeInstanceId: theory, reason: "rule" },
    ]);
  });

  it("another card's '(thwart)' event is not offered the scheme, and an unlabeled event removes nothing from it", () => {
    const { state, deps, theory, other } = start();
    const given = giveCard(state, P1, PROBE.id);
    const asked = applyCommand(given.state, playCommand(P1, given.id), deps);
    if (!asked.ok) throw new Error(asked.error.message);
    expect(offered(asked.state)).toEqual([other]);
    const swept = giveCard(state, P1, SWEEP.id);
    const after = run(deps, swept.state, playCommand(P1, swept.id));
    expect([threat(after.state, theory), threat(after.state, other)]).toEqual([6, 5]);
  });

  it("a '(thwart)' named ability is offered the scheme and thwarts it", () => {
    const { state, deps, theory, other, lab } = start(STRING_PROBE);
    const asked = applyCommand(state, use(lab, STRING_PROBE), deps);
    if (!asked.ok) throw new Error(asked.error.message);
    expect([...offered(asked.state)].sort()).toEqual([theory, other].sort());
    const pickTheory = (at: GameState): readonly string[] => {
      const option = at.pendingChoice?.options.find((o) => o.ref.kind === "card" && o.ref.instanceId === theory);
      return option ? [option.optionId] : defaultPick(at);
    };
    const { session, events } = driveSession(startSession(state), deps, [use(lab, STRING_PROBE)], pickTheory);
    const after = { state: session.state, events };
    expect([threat(after.state, theory), threat(after.state, other)]).toEqual([5, 6]);
    expect(blockedOn(after.events, theory)).toEqual([]);
  });

  it("the named ability may move threat off it (RRG 1.8 'Move', p. 30): 6 to 4, main scheme +2", () => {
    const { state, deps, theory, main, lab } = start(STRING_SHIFT);
    const before = threat(state, main);
    const after = run(deps, state, use(lab, STRING_SHIFT));
    expect([threat(after.state, theory), threat(after.state, main)]).toEqual([4, before + 2]);
  });
});
