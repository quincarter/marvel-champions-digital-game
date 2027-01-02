/**
 * Issue #1177 review findings on `targetChosen` (`resolve/targeted.ts`):
 *
 * 1. A fixed or group target is selected once, then announced, then the effect resolves on that selection. RRG v1.8
 *    "Target" (p. 42): a card "becomes the target … for the duration of that … ability's resolution", and stays a
 *    valid target while any part of the ability can affect it; "Interrupt" (p. 25): "when … is targeted" resolves
 *    before the effect does. So an interrupt that changes who matches the group adds nobody (never targeted) and drops
 *    a held target only when it left play, not when it stops matching the group's qualifier (rules expert,
 *    2026-12-04; cf. FFG ruling Oct 9, 2026, Rogue; Jan 25, 2024 #143, Iron Fist).
 * 2. A `forEachCard` pass targets its card only through an effect that resolves: an `if` branch not taken or a
 *    `chooseOne` option not chosen directs nothing at it.
 */

import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps } from "./abilities.js";
import type { Command } from "./commands.js";
import { replay, startSession } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId } from "./ids.js";
import { mustInstance, mustPlayer } from "./query.js";
import { cardsInPlay } from "./select.js";
import type { EffectSpec, TargetQuery } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { defaultPick } from "./testing/scenario.js";
import { stubAlly, stubMinion, stubSupport } from "./testing/fixtures.js";
import { copiesOf, gameAtFirstTurn, minionEngagedWith, P1, P2, playerCardIntoPlay } from "./testing/wave3.js";

const def = (definition: AbilityDefinition) => definition;
const n = (value: number) => ({ kind: "const", value }) as const;
const P1_IDENTITY: TargetQuery = { categories: ["identity"], controller: "you" };
const P1_HERO = { kind: "identityOf", player: { kind: "id", playerId: P1 } } as const;
const P2_HERO = { kind: "identityOf", player: { kind: "id", playerId: P2 } } as const;
/** Heard only for an Action's targeting, so the interrupt's own effects never set it off again. */
const ON_P1_TARGETED = { on: "targetChosen", targetIs: P1_IDENTITY, eventIs: { abilityTiming: "action" } } as const;

/** "Forced Interrupt: When your hero is targeted by an Action, exhaust P2's hero" (P2's hero joins the group). */
const JOIN_INTERRUPT = stubAbility(
  "join.interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, on: ON_P1_TARGETED },
    effects: [{ kind: "exhaust", target: P2_HERO }],
  }),
);
const JOIN = stubSupport({ id: "join", cost: 0, abilities: [JOIN_INTERRUPT.ref] });
/** "…, ready your hero and exhaust P2's hero" (P1's hero stops matching the group, P2's joins it). */
const SWAP_INTERRUPT = stubAbility(
  "swap.interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, on: ON_P1_TARGETED },
    effects: [
      { kind: "ready", target: P1_HERO },
      { kind: "exhaust", target: P2_HERO },
    ],
  }),
);
const SWAP = stubSupport({ id: "swap", cost: 0, abilities: [SWAP_INTERRUPT.ref] });
/** "…, give your hero a tough status card" (Namor's Arrogance). */
const TOUGHEN_INTERRUPT = stubAbility(
  "toughen.interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, on: ON_P1_TARGETED },
    effects: [{ kind: "giveStatus", target: P1_HERO, status: "tough" }],
  }),
);
const TOUGHEN = stubSupport({ id: "toughen", cost: 0, abilities: [TOUGHEN_INTERRUPT.ref] });
const VICTIM_QUERY: TargetQuery = { categories: ["ally"], trait: "VICTIM" as never };
/** "…, discard the VICTIM ally" (a held target leaves play). */
const DISMISS_INTERRUPT = stubAbility(
  "dismiss.interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, on: ON_P1_TARGETED },
    effects: [{ kind: "discardFromPlay", target: { kind: "each", query: VICTIM_QUERY } }],
  }),
);
const DISMISS = stubSupport({ id: "dismiss", cost: 0, abilities: [DISMISS_INTERRUPT.ref] });
const VICTIM = stubAlly({ id: "victim", traits: ["VICTIM" as never], cost: 0, atk: 1, thw: 1, hp: 3 });
const EXHAUSTED_IDENTITY = { kind: "each", query: { categories: ["identity"], exhausted: true } } as const;

/** An ally's Action: "Deal 1 damage to each exhausted identity" (a group, no choice). */
const BLASTER_ACTION = stubAbility(
  "blaster.action",
  def({
    trigger: { kind: "action" },
    effects: [
      {
        kind: "dealDamage",
        target: { kind: "each", query: { categories: ["identity"], exhausted: true } },
        amount: n(1),
      },
    ],
  }),
);
const BLASTER = stubAlly({ id: "blaster", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [BLASTER_ACTION.ref] });
/** An ally's Action: "Move 1 damage from this ally to the exhausted identity." */
const SHIFT_ACTION = stubAbility(
  "shift.action",
  def({
    trigger: { kind: "action" },
    effects: [{ kind: "moveDamage", moveDamageFrom: { kind: "self" }, target: EXHAUSTED_IDENTITY, amount: n(1) }],
  }),
);
const SHIFT = stubAlly({ id: "shift", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [SHIFT_ACTION.ref] });
/** An ally's Action: "Deal 1 damage to each character you control." */
const SWEEP_ACTION = stubAbility(
  "sweep.action",
  def({
    trigger: { kind: "action" },
    effects: [
      {
        kind: "dealDamage",
        target: { kind: "each", query: { categories: ["character"], controller: "you" } },
        amount: n(1),
      },
    ],
  }),
);
const SWEEP = stubAlly({ id: "sweep", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [SWEEP_ACTION.ref] });
/** An ally's Action: "Each exhausted identity gets +1 ATK until the end of the round" (a lasting effect). */
const RALLY_ACTION = stubAbility(
  "rally.action",
  def({
    trigger: { kind: "action" },
    effects: [{ kind: "modifyStatUntil", stat: "atk", amount: n(1), target: EXHAUSTED_IDENTITY, until: "endOfRound" }],
  }),
);
const RALLY = stubAlly({ id: "rally", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [RALLY_ACTION.ref] });
/** An ally's Action: "For each exhausted identity, deal 1 damage to it." */
const ROLL_ACTION = stubAbility(
  "roll.action",
  def({
    trigger: { kind: "action" },
    effects: [
      {
        kind: "forEachCard",
        cards: EXHAUSTED_IDENTITY,
        slot: "it",
        effects: [{ kind: "dealDamage", target: { kind: "slot", slot: "it" }, amount: n(1) }],
      },
    ],
  }),
);
const ROLL = stubAlly({ id: "roll", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [ROLL_ACTION.ref] });

const IT = { kind: "slot", slot: "it" } as const;
const eachP1Identity = (effects: readonly EffectSpec[]): EffectSpec => ({
  kind: "forEachCard",
  cards: { kind: "each", query: P1_IDENTITY },
  slot: "it",
  effects,
});
/** "For each identity you control: if it has a tough status card, deal 1 damage to it." */
const PROBE_ACTION = stubAbility(
  "probe.action",
  def({
    trigger: { kind: "action" },
    effects: [
      eachP1Identity([
        {
          kind: "if",
          condition: { kind: "hasStatus", of: IT, status: "tough" },
          then: [{ kind: "dealDamage", target: IT, amount: n(1) }],
        },
      ]),
    ],
  }),
);
const PROBE = stubAlly({ id: "probe", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [PROBE_ACTION.ref] });
/** "For each identity you control, choose one: deal 1 damage to it, or heal 1 damage from this ally." */
const PICKER_ACTION = stubAbility(
  "picker.action",
  def({
    trigger: { kind: "action" },
    effects: [
      eachP1Identity([
        {
          kind: "chooseOne",
          chooser: { kind: "controller" },
          options: [
            { label: "hit", effects: [{ kind: "dealDamage", target: IT, amount: n(1) }] },
            { label: "mend", effects: [{ kind: "heal", target: { kind: "self" }, amount: n(1) }] },
          ],
        },
      ]),
    ],
  }),
);
const PICKER = stubAlly({ id: "picker", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [PICKER_ACTION.ref] });

const CARDS = [JOIN, SWAP, TOUGHEN, DISMISS, VICTIM, BLASTER, SHIFT, SWEEP, RALLY, ROLL, PROBE, PICKER];
const deps = depsOf(
  JOIN_INTERRUPT,
  SWAP_INTERRUPT,
  TOUGHEN_INTERRUPT,
  DISMISS_INTERRUPT,
  BLASTER_ACTION,
  SHIFT_ACTION,
  SWEEP_ACTION,
  RALLY_ACTION,
  ROLL_ACTION,
  PROBE_ACTION,
  PICKER_ACTION,
);

const heroOf = (state: GameState, player: typeof P1 | typeof P2) => mustPlayer(state, player).identity.instanceId;
/** The `targetChosen` events raised (each logs `initiated` once). */
const targeted = (events: readonly GameEvent[]): readonly InstanceId[] =>
  events.flatMap((e) =>
    e.type === "triggerEvent" && e.phase === "initiated" && e.event.kind === "targetChosen" ? [e.event.targetId] : [],
  );

function start(...cards: readonly (typeof JOIN)[]): GameState {
  let state = gameAtFirstTurn({ cards: CARDS, deps, players: 2, deck: CARDS.map((card) => card.id) });
  for (const card of cards) state = playerCardIntoPlay(state, card.id).state;
  return state;
}

function patch(state: GameState, id: InstanceId, change: (instance: GameState["instances"][string]) => object) {
  const instance = state.instances[id]!;
  return { ...state, instances: { ...state.instances, [id]: { ...instance, ...change(instance) } } } as GameState;
}

function use(
  state: GameState,
  card: string,
  abilityId: string,
  using: EngineDeps = deps,
  pick: (state: GameState) => readonly string[] = defaultPick,
) {
  const command: Command = {
    type: "useAbility",
    playerId: P1,
    cardInstanceId: Object.values(state.instances).find((i) => i.cardId === card)!.instanceId,
    abilityId: abilityId as never,
    payment: [],
  };
  const driven = driveSession(startSession(state), using, [command], pick);
  const replayed = replay(driven.session.log, using);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(driven.session.state);
  return { state: driven.session.state, events: driven.events };
}

describe("issue #1177: a group target is held from its announcement to its resolution", () => {
  /** P1's hero exhausted (the group "each exhausted identity" is P1's hero alone), the blaster in play. */
  const setUp = (listener: typeof JOIN, actor: typeof BLASTER = BLASTER) => {
    const placed = playerCardIntoPlay(start(listener), actor.id).state;
    return patch(placed, heroOf(placed, P1), () => ({ exhausted: true }));
  };
  const damaged = (events: readonly GameEvent[]): readonly InstanceId[] =>
    events.flatMap((e) => (e.type === "damageDealt" ? [e.targetInstanceId] : []));

  it("a character that joins the group in the targeted window is not added", () => {
    const state = setUp(JOIN);
    const { state: after, events } = use(state, BLASTER.id, BLASTER_ACTION.ref.id);
    expect(targeted(events)).toEqual([heroOf(state, P1)]);
    // P2's hero is exhausted now, but was never targeted.
    expect(mustInstance(after, heroOf(after, P2))).toMatchObject({ exhausted: true, damage: 0 });
    expect(mustInstance(after, heroOf(after, P1)).damage).toBe(1);
    expect(damaged(events)).toEqual([heroOf(state, P1)]);
  });

  it("a held target that stops matching the group stays a target; one that joins is not added", () => {
    const state = setUp(SWAP);
    const { state: after, events } = use(state, BLASTER.id, BLASTER_ACTION.ref.id);
    expect(targeted(events)).toEqual([heroOf(state, P1)]);
    // Readied in the window, P1's hero is still the target (RRG v1.8 "Target", p. 42; ruling Oct 9, 2026, Rogue).
    expect(mustInstance(after, heroOf(after, P1))).toMatchObject({ exhausted: false, damage: 1 });
    expect(mustInstance(after, heroOf(after, P2))).toMatchObject({ exhausted: true, damage: 0 });
    expect(damaged(events)).toEqual([heroOf(state, P1)]);
  });

  it("a move of damage goes to the held target, not to one that joins", () => {
    const placed = setUp(SWAP, SHIFT);
    const mover = Object.values(placed.instances).find((i) => i.cardId === SHIFT.id)!.instanceId;
    const state = patch(placed, mover, () => ({ damage: 2 }));
    const { state: after, events } = use(state, SHIFT.id, SHIFT_ACTION.ref.id);
    expect(targeted(events)).toEqual([heroOf(state, P1)]);
    expect(mustInstance(after, heroOf(after, P1))).toMatchObject({ exhausted: false, damage: 1 });
    expect(mustInstance(after, heroOf(after, P2)).damage).toBe(0);
    expect(mustInstance(after, mover).damage).toBe(1);
  });

  it("a held target that leaves play in the window is dropped", () => {
    const placed = playerCardIntoPlay(playerCardIntoPlay(start(DISMISS), SWEEP.id).state, VICTIM.id);
    const { state: after, events } = use(placed.state, SWEEP.id, SWEEP_ACTION.ref.id);
    expect(targeted(events)).toEqual([heroOf(placed.state, P1)]);
    expect(placed.state.instances[placed.id]).toBeDefined();
    expect(damaged(events)).not.toContain(placed.id);
    expect(damaged(events)).toContain(heroOf(placed.state, P1));
    expect(cardsInPlay(after)).not.toContain(placed.id);
  });

  it("a lasting effect made on a changed group names the held cards and keeps no held binding", () => {
    const state = setUp(JOIN, RALLY);
    const { state: after, events } = use(state, RALLY.id, RALLY_ACTION.ref.id);
    expect(targeted(events)).toEqual([heroOf(state, P1)]);
    const made = after.lastingEffects.filter((effect) => effect.kind === "statModifier");
    expect(made).toHaveLength(1);
    expect(made[0]).toMatchObject({ targets: [heroOf(state, P1)] });
    expect(JSON.stringify(after.lastingEffects)).not.toContain("#targeted.");
  });

  it("a for-each fixes its set before the targeted window: a card that joins gets no pass", () => {
    const state = setUp(JOIN, ROLL);
    const { state: after, events } = use(state, ROLL.id, ROLL_ACTION.ref.id);
    expect(targeted(events)).toEqual([heroOf(state, P1)]);
    expect(mustInstance(after, heroOf(after, P2))).toMatchObject({ exhausted: true, damage: 0 });
    expect(damaged(events)).toEqual([heroOf(state, P1)]);
  });

  it("with the group unchanged, the effect resolves as written", () => {
    const state = setUp(TOUGHEN);
    const { state: after, events } = use(state, BLASTER.id, BLASTER_ACTION.ref.id);
    expect(targeted(events)).toEqual([heroOf(state, P1)]);
    // The tough status card arrived first and took the damage.
    expect(mustInstance(after, heroOf(after, P1))).toMatchObject({ damage: 0 });
    expect(mustInstance(after, heroOf(after, P1)).statuses.tough).toBe(0);
  });
});

describe("issue #1177: a for-each pass targets its card only through an effect that resolves", () => {
  it("an `if` branch not taken targets nothing", () => {
    const placed = playerCardIntoPlay(start(TOUGHEN), PROBE.id).state;
    const { state: after, events } = use(placed, PROBE.id, PROBE_ACTION.ref.id);
    expect(targeted(events)).toEqual([]);
    expect(mustInstance(after, heroOf(after, P1))).toMatchObject({ damage: 0 });
    expect(mustInstance(after, heroOf(after, P1)).statuses.tough).toBe(0);
  });

  it("an `if` branch taken targets the card once, before its damage", () => {
    const placed = playerCardIntoPlay(start(TOUGHEN), PROBE.id).state;
    const tough = patch(placed, heroOf(placed, P1), (instance) => ({
      statuses: { ...instance.statuses, tough: 1 },
    }));
    const { state: after, events } = use(tough, PROBE.id, PROBE_ACTION.ref.id);
    expect(targeted(events)).toEqual([heroOf(tough, P1)]);
    // The tough status card it had (a second one is not given) took the damage.
    expect(mustInstance(after, heroOf(after, P1))).toMatchObject({ damage: 0 });
    expect(mustInstance(after, heroOf(after, P1)).statuses.tough).toBe(0);
  });

  const choosing =
    (option: string) =>
    (state: GameState): readonly string[] =>
      state.pendingChoice?.prompt.kind === "chooseOption" ? [option] : defaultPick(state);

  it("a `chooseOne` option not chosen targets nothing", () => {
    const placed = playerCardIntoPlay(start(TOUGHEN), PICKER.id).state;
    const { state: after, events } = use(placed, PICKER.id, PICKER_ACTION.ref.id, deps, choosing("1"));
    expect(targeted(events)).toEqual([]);
    expect(mustInstance(after, heroOf(after, P1)).statuses.tough).toBe(0);
  });

  it("the chosen option directed at the card targets it once", () => {
    const placed = playerCardIntoPlay(start(TOUGHEN), PICKER.id).state;
    const { state: after, events } = use(placed, PICKER.id, PICKER_ACTION.ref.id, deps, choosing("0"));
    expect(targeted(events)).toEqual([heroOf(placed, P1)]);
    expect(mustInstance(after, heroOf(after, P1))).toMatchObject({ damage: 0 });
    expect(mustInstance(after, heroOf(after, P1)).statuses.tough).toBe(0);
  });
});

// RRG v1.8 "Target" (p. 42) and "Activation" (p. 5); FFG ruling Sept 12, 2025 (Pursued by the Past): an enemy an
// ability makes attack is that ability's target, so the enemies are held from their announcement as any group is.
describe("issue #1177: the enemies an ability makes attack are held through their targeted windows", () => {
  const FIRST = stubMinion({ id: "first", traits: ["FIRST" as never], atk: 1, sch: 1, hp: 5, boostIcons: 0 });
  const SECOND = stubMinion({ id: "second", traits: ["SECOND" as never], atk: 1, sch: 1, hp: 5, boostIcons: 0 });
  const minionWith = (trait: string) =>
    ({ kind: "each", query: { categories: ["minion"], trait: trait as never } }) as const;
  const ON_MINION_TARGETED = {
    on: "targetChosen",
    targetIs: { categories: ["minion"] },
    eventIs: { abilityTiming: "action" },
  } as const;
  /** "Forced Interrupt: When a minion is targeted by an Action, exhaust SECOND" (SECOND joins the group). */
  const GROW_INTERRUPT = stubAbility(
    "grow.interrupt",
    def({
      trigger: { kind: "interrupt", forced: true, on: ON_MINION_TARGETED },
      effects: [{ kind: "exhaust", target: minionWith("SECOND") }],
    }),
  );
  const GROW = stubSupport({ id: "grow", cost: 0, abilities: [GROW_INTERRUPT.ref] });
  /** "…, discard FIRST and exhaust SECOND" (the held minion leaves play, another joins the group). */
  const REPLACE_INTERRUPT = stubAbility(
    "replace.interrupt",
    def({
      trigger: { kind: "interrupt", forced: true, on: ON_MINION_TARGETED },
      effects: [
        { kind: "discardFromPlay", target: minionWith("FIRST") },
        { kind: "exhaust", target: minionWith("SECOND") },
      ],
    }),
  );
  const REPLACE = stubSupport({ id: "replace", cost: 0, abilities: [REPLACE_INTERRUPT.ref] });
  /** An ally's Action: "Each exhausted minion attacks you. Then give your hero a tough status card." */
  const CALL_ACTION = stubAbility(
    "call.action",
    def({
      trigger: { kind: "action" },
      effects: [
        {
          kind: "enemyAttack",
          enemies: { kind: "each", query: { categories: ["minion"], exhausted: true } },
          against: { kind: "controller" },
        },
        { kind: "then", effects: [{ kind: "giveStatus", target: P1_HERO, status: "tough" }] },
      ],
    }),
  );
  const CALL = stubAlly({ id: "call", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [CALL_ACTION.ref] });
  const enemyDeps = depsOf(GROW_INTERRUPT, REPLACE_INTERRUPT, CALL_ACTION);
  const cards = [FIRST, SECOND, GROW, REPLACE, CALL];

  /** FIRST (exhausted: the group) and SECOND (ready) engaged with P1, the listener and the caller in play. */
  function setUp(listener: typeof GROW) {
    let state = gameAtFirstTurn({
      cards,
      deps: enemyDeps,
      players: 2,
      deck: cards.map((card) => card.id),
      encounter: [...copiesOf(FIRST.id, 3), ...copiesOf(SECOND.id, 3)],
    });
    state = playerCardIntoPlay(playerCardIntoPlay(state, listener.id).state, CALL.id).state;
    const first = minionEngagedWith(state, FIRST.id);
    const second = minionEngagedWith(first.state, SECOND.id);
    return { state: patch(second.state, first.id, () => ({ exhausted: true })), first: first.id, second: second.id };
  }
  const attackers = (events: readonly GameEvent[]): readonly InstanceId[] =>
    events.flatMap((e) =>
      e.type === "triggerEvent" && e.phase === "initiated" && e.event.kind === "enemyAttack"
        ? [e.event.enemyInstanceId]
        : [],
    );

  it("an enemy that joins the group in the window does not attack", () => {
    const { state, first, second } = setUp(GROW);
    const { state: after, events } = use(state, CALL.id, CALL_ACTION.ref.id, enemyDeps);
    expect(targeted(events)).toEqual([first]);
    expect(mustInstance(after, second).exhausted).toBe(true);
    expect(attackers(events)).toEqual([first]);
  });

  it('a held enemy that leaves play leaves "each … attacks you" vacuously resolved: its "then" resolves', () => {
    const { state, first } = setUp(REPLACE);
    const { state: after, events } = use(state, CALL.id, CALL_ACTION.ref.id, enemyDeps);
    expect(targeted(events)).toEqual([first]);
    expect(cardsInPlay(after)).not.toContain(first);
    expect(attackers(events)).toEqual([]);
    expect(events.some((e) => e.type === "thenSkipped")).toBe(false);
    expect(mustInstance(after, heroOf(after, P1)).statuses.tough).toBe(1);
  });
});
