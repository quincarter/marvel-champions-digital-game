/**
 * Issue #1177: "When [character] is targeted by another friendly character's Action" (`TriggerEvent targetChosen`,
 * `resolve/targeted.ts`). Synthetic cards shaped like community pack `namor-ody`'s Namor, Arrogance; the listener sits
 * on a support so the stub hero can hold it, and names P1's identity as the targeted character.
 *
 * Sources: RRG 1.8 "Target" (p. 42): a character an ability's effect is directed at is its target, chosen or named by
 * a group ("each hero"). "You, Your" (p. 49) and "Event" (p. 18): an event is performed by its player's identity; a
 * support by no character. Rules expert, 2026-12-04: "another friendly character's Action" counts another player's
 * identity, any ally (the targeted hero's own too), events and upgrades; never a support, never a basic power.
 * "Interrupt" (p. 25): "when … is targeted" resolves before the targeting effect does.
 */

import { describe, expect, it } from "vitest";
import type { AbilityDefinition } from "./abilities.js";
import type { Command } from "./commands.js";
import { replay, sessionApply, startSession, type GameSession } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { EngineDeps } from "./abilities.js";
import { activeVillain, mustInstance, mustPlayer } from "./query.js";
import type { EffectSpec, TargetQuery } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { defaultPick, giveCard } from "./testing/scenario.js";
import { stubAlly, stubEvent, stubSupport } from "./testing/fixtures.js";
import { gameAtFirstTurn, P1, P2, playerCardIntoPlay, playFree } from "./testing/wave3.js";

const def = (definition: AbilityDefinition) => definition;
const n = (value: number) => ({ kind: "const", value }) as const;
const yourIdentity = { kind: "identityOf", player: { kind: "controller" } } as const;
const P1_IDENTITY: TargetQuery = { categories: ["identity"], controller: "you" };

/**
 * What `forcedInterrupt(on.targeted(<your identity>, { byTiming: "action", byOther: true, byFriendly: true }),
 * giveTough(yourIdentity))` compiles to, forced so the driver uses it without a choice.
 */
const ARROGANCE_INTERRUPT = stubAbility(
  "arrogance.interrupt",
  def({
    trigger: {
      kind: "interrupt",
      forced: true,
      on: {
        on: "targetChosen",
        targetIs: P1_IDENTITY,
        eventIs: { abilityTiming: "action", performer: "other" },
        sourceIs: { categories: ["character"], not: { controller: "encounter" } },
      },
    },
    effects: [{ kind: "giveStatus", target: yourIdentity, status: "tough" }],
  }),
);
const ARROGANCE = stubSupport({ id: "arrogance", cost: 0, abilities: [ARROGANCE_INTERRUPT.ref] });

/** "When the villain is targeted, …": no performer filter, so only whether the event is raised at all is read. */
const WATCH_INTERRUPT = stubAbility(
  "watch.interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, on: { on: "targetChosen", targetIs: { categories: ["villain"] } } },
    effects: [{ kind: "giveStatus", target: yourIdentity, status: "tough" }],
  }),
);
const WATCH = stubSupport({ id: "watch", cost: 0, abilities: [WATCH_INTERRUPT.ref] });

const choose = (query: TargetQuery): readonly EffectSpec[] => [
  { kind: "chooseTarget", slot: "t", query, chooser: { kind: "controller" } },
  { kind: "dealDamage", target: { kind: "slot", slot: "t" }, amount: n(1) },
];
/** An Action event: "Deal 1 damage to another player's identity" (played by P2, it can only pick P1's). */
const POKE_OTHER_ACTION = stubAbility(
  "pokeother.action",
  def({ trigger: { kind: "action" }, effects: choose({ categories: ["identity"], controller: "other" }) }),
);
const POKE_OTHER = stubEvent({ id: "pokeother", cost: 0, abilities: [POKE_OTHER_ACTION.ref] });
/** An Action event: "Deal 1 damage to your identity", P1's own. */
const POKE_SELF_ACTION = stubAbility(
  "pokeself.action",
  def({ trigger: { kind: "action" }, effects: choose(P1_IDENTITY) }),
);
const POKE_SELF = stubEvent({ id: "pokeself", cost: 0, abilities: [POKE_SELF_ACTION.ref] });
/** An ally's Action: "Deal 1 damage to each identity you control" (a group target, no choice). */
const BUDDY_ACTION = stubAbility(
  "buddy.action",
  def({
    trigger: { kind: "action" },
    effects: [{ kind: "dealDamage", target: { kind: "each", query: P1_IDENTITY }, amount: n(1) }],
  }),
);
const BUDDY = stubAlly({ id: "buddy", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [BUDDY_ACTION.ref] });
/** A support's Action: "Deal 1 damage to your identity", by choice. */
const GADGET_ACTION = stubAbility("gadget.action", def({ trigger: { kind: "action" }, effects: choose(P1_IDENTITY) }));
const GADGET = stubSupport({ id: "gadget", cost: 0, abilities: [GADGET_ACTION.ref] });

const EACH_HERO = { kind: "each", query: { categories: ["identity"] } } as const;
/** An ally's Action: "Heal 1 damage from each identity. Then ready each identity." (two effects, the second in a "then"). */
const MEDIC_ACTION = stubAbility(
  "medic.action",
  def({
    trigger: { kind: "action" },
    effects: [
      { kind: "heal", target: EACH_HERO, amount: n(1) },
      { kind: "then", effects: [{ kind: "ready", target: EACH_HERO }] },
    ],
  }),
);
const MEDIC = stubAlly({ id: "medic", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [MEDIC_ACTION.ref] });
/** An ally's Action: "Heal 2 damage from your hero." */
const NURSE_ACTION = stubAbility(
  "nurse.action",
  def({ trigger: { kind: "action" }, effects: [{ kind: "heal", target: yourIdentity, amount: n(2) }] }),
);
const NURSE = stubAlly({ id: "nurse", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [NURSE_ACTION.ref] });
/** An ally's Action: "Choose an identity you control. Deal 1 damage to it. Then heal 1 damage from your hero." */
const PAL_ACTION = stubAbility(
  "pal.action",
  def({
    trigger: { kind: "action" },
    effects: [
      ...choose(P1_IDENTITY),
      { kind: "then", effects: [{ kind: "heal", target: yourIdentity, amount: n(1) }] },
    ],
  }),
);
const PAL = stubAlly({ id: "pal", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [PAL_ACTION.ref] });

const ALL_IDENTITIES: TargetQuery = { categories: ["identity"] };
/** An ally's Action: "Deal 2 damage, divided as you choose among identities." */
const SPLITTER_ACTION = stubAbility(
  "splitter.action",
  def({
    trigger: { kind: "action" },
    effects: [{ kind: "divide", what: "damage", amount: n(2), among: ALL_IDENTITIES, chooser: { kind: "controller" } }],
  }),
);
const SPLITTER = stubAlly({ id: "splitter", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [SPLITTER_ACTION.ref] });
/** An ally's Action: "Assign 2 damage among identities you control" (one point at a time). */
const ASSIGNER_ACTION = stubAbility(
  "assigner.action",
  def({
    trigger: { kind: "action" },
    effects: [{ kind: "assignDamage", amount: n(2), among: P1_IDENTITY, chooser: { kind: "controller" } }],
  }),
);
const ASSIGNER = stubAlly({ id: "assigner", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [ASSIGNER_ACTION.ref] });
/** The same, one character at a time, each share settled before the next pick. */
const PACER_ACTION = stubAbility(
  "pacer.action",
  def({
    trigger: { kind: "action" },
    effects: [
      { kind: "assignDamage", amount: n(2), among: P1_IDENTITY, chooser: { kind: "controller" }, sequential: true },
    ],
  }),
);
const PACER = stubAlly({ id: "pacer", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [PACER_ACTION.ref] });
/** An ally's Action: "For each identity you control, deal 1 damage to it." */
const SWEEPER_ACTION = stubAbility(
  "sweeper.action",
  def({
    trigger: { kind: "action" },
    effects: [
      {
        kind: "forEachCard",
        cards: { kind: "each", query: P1_IDENTITY },
        slot: "it",
        effects: [{ kind: "dealDamage", target: { kind: "slot", slot: "it" }, amount: n(1) }],
      },
    ],
  }),
);
const SWEEPER = stubAlly({ id: "sweeper", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [SWEEPER_ACTION.ref] });

/** "Forced Interrupt: When the villain is targeted, give an identity a tough status card" (a choice, so it pauses). */
const LOOKOUT_INTERRUPT = stubAbility(
  "lookout.interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, on: { on: "targetChosen", targetIs: { categories: ["villain"] } } },
    effects: [
      { kind: "chooseTarget", slot: "who", query: ALL_IDENTITIES, chooser: { kind: "controller" } },
      { kind: "giveStatus", target: { kind: "slot", slot: "who" }, status: "tough" },
    ],
  }),
);
const LOOKOUT = stubSupport({ id: "lookout", cost: 0, abilities: [LOOKOUT_INTERRUPT.ref] });
/** "Hero Action (attack): Deal 2 damage divided among enemies. Then deal 1 damage to your hero." */
const SCATTER_ACTION = stubAbility(
  "scatter.action",
  def({
    trigger: { kind: "action" },
    label: ["attack"],
    effects: [
      {
        kind: "divide",
        what: "damage",
        amount: n(2),
        among: { categories: ["enemy"] },
        chooser: { kind: "controller" },
      },
      { kind: "then", effects: [{ kind: "dealDamage", target: yourIdentity, amount: n(1) }] },
    ],
  }),
);
const SCATTER = stubEvent({ id: "scatter", cost: 0, abilities: [SCATTER_ACTION.ref] });
/** An ally's Action with a cost written as its first effect: "Deal 1 damage to your hero → Heal 1 damage from your hero." */
const costly = (id: string, label: boolean) =>
  stubAbility(
    `${id}.action`,
    def({
      trigger: { kind: "action" },
      ...(label ? { label: ["thwart" as const] } : {}),
      costEffects: 1,
      effects: [
        { kind: "dealDamage", target: yourIdentity, amount: n(1) },
        { kind: "heal", target: yourIdentity, amount: n(1) },
      ],
    }),
  );
const TOLL_ACTION = costly("toll", false);
const TOLL = stubAlly({ id: "toll", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [TOLL_ACTION.ref] });
const LABELED_TOLL_ACTION = costly("labeled-toll", true);
const LABELED_TOLL = stubAlly({
  id: "labeled-toll",
  cost: 0,
  atk: 1,
  thw: 1,
  hp: 3,
  abilities: [LABELED_TOLL_ACTION.ref],
});

const CARDS = [
  LOOKOUT,
  SCATTER,
  TOLL,
  LABELED_TOLL,
  ARROGANCE,
  WATCH,
  POKE_OTHER,
  POKE_SELF,
  BUDDY,
  GADGET,
  MEDIC,
  NURSE,
  PAL,
  SPLITTER,
  ASSIGNER,
  PACER,
  SWEEPER,
];
const ALL = [
  ARROGANCE_INTERRUPT,
  WATCH_INTERRUPT,
  POKE_OTHER_ACTION,
  POKE_SELF_ACTION,
  BUDDY_ACTION,
  GADGET_ACTION,
  MEDIC_ACTION,
  NURSE_ACTION,
  PAL_ACTION,
  SPLITTER_ACTION,
  ASSIGNER_ACTION,
  PACER_ACTION,
  SWEEPER_ACTION,
  LOOKOUT_INTERRUPT,
  SCATTER_ACTION,
  TOLL_ACTION,
  LABELED_TOLL_ACTION,
];
const deps = depsOf(...ALL);
/** The same cards with nothing listening for `targetChosen`. */
const quietDeps = depsOf(
  POKE_OTHER_ACTION,
  POKE_SELF_ACTION,
  BUDDY_ACTION,
  GADGET_ACTION,
  SPLITTER_ACTION,
  ASSIGNER_ACTION,
);

const identityOf = (state: GameState) => mustPlayer(state, P1).identity.instanceId;
const targetedEvents = (events: readonly GameEvent[]) =>
  events.filter((e) => e.type === "triggerEvent" && e.event.kind === "targetChosen");
/** One per `targetChosen` raised (its `initiated` line; each also logs `resolved`). */
const targetings = (events: readonly GameEvent[]) =>
  targetedEvents(events).filter((e) => e.type === "triggerEvent" && e.phase === "initiated");

/** Two seats; P1 holds the given supports. */
function start(using: EngineDeps, ...supports: readonly (typeof ARROGANCE)[]): GameState {
  let state = gameAtFirstTurn({ cards: CARDS, deps: using, players: 2, deck: CARDS.map((card) => card.id) });
  for (const support of supports) state = playerCardIntoPlay(state, support.id).state;
  return state;
}

function run(state: GameState, using: EngineDeps, ...commands: readonly Command[]) {
  return runPicking(state, using, defaultPick, ...commands);
}

function runPicking(
  state: GameState,
  using: EngineDeps,
  pick: (state: GameState) => readonly string[],
  ...commands: readonly Command[]
) {
  const driven = driveSession(startSession(state), using, commands, pick);
  const replayed = replay(driven.session.log, using);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(driven.session.state);
  return { state: driven.session.state, events: driven.events };
}

const use = (state: GameState, card: string, abilityId: string, playerId = P1): Command => ({
  type: "useAbility",
  playerId,
  cardInstanceId: Object.values(state.instances).find((i) => i.cardId === card)!.instanceId,
  abilityId: abilityId as never,
  payment: [],
});

describe("issue #1177: `targetChosen`, a character targeted by another friendly character's Action", () => {
  it("another player's event that targets the hero fires the interrupt before its damage", () => {
    const { state: after, events } = playFree(start(deps, ARROGANCE), deps, POKE_OTHER.id, P2);
    expect(targetedEvents(events).length).toBeGreaterThan(0);
    // The tough status card arrived first and absorbed the damage.
    expect(mustInstance(after, identityOf(after))).toMatchObject({ damage: 0 });
    expect(mustInstance(after, identityOf(after)).statuses.tough).toBe(0);
    const event = events.find((e) => e.type === "triggerEvent" && e.event.kind === "targetChosen");
    expect(event?.type === "triggerEvent" && event.event).toMatchObject({
      kind: "targetChosen",
      targetId: identityOf(after),
      abilityTiming: "action",
      performer: "other",
      performerInstanceId: mustPlayer(after, P2).identity.instanceId,
      controllerId: P2,
    });
  });

  it("the hero's own ally's Action naming it in a group fires it", () => {
    const placed = playerCardIntoPlay(start(deps, ARROGANCE), BUDDY.id);
    const { state: after } = run(placed.state, deps, use(placed.state, BUDDY.id, BUDDY_ACTION.ref.id));
    expect(mustInstance(after, identityOf(after))).toMatchObject({ damage: 0 });
    expect(mustInstance(after, identityOf(after)).statuses.tough).toBe(0);
  });

  it("the hero's own Action event does not (it is performed by the hero itself)", () => {
    const { state: after, events } = playFree(start(deps, ARROGANCE), deps, POKE_SELF.id);
    expect(mustInstance(after, identityOf(after)).damage).toBe(1);
    expect(mustInstance(after, identityOf(after)).statuses.tough).toBe(0);
    // Not matched (the target performed it), so not heard and never pushed.
    expect(targetedEvents(events)).toHaveLength(0);
  });

  it("a support's Action does not (no character performs it)", () => {
    const placed = playerCardIntoPlay(start(deps, ARROGANCE), GADGET.id);
    const { state: after } = run(placed.state, deps, use(placed.state, GADGET.id, GADGET_ACTION.ref.id));
    expect(mustInstance(after, identityOf(after)).damage).toBe(1);
    expect(mustInstance(after, identityOf(after)).statuses.tough).toBe(0);
  });

  it("a basic attack raises no `targetChosen` (a game function, not an ability)", () => {
    const state = start(deps, WATCH);
    const { state: after, events } = run(
      state,
      deps,
      { type: "changeForm", playerId: P1 },
      {
        type: "basicAttack",
        playerId: P1,
        attackerInstanceId: identityOf(state),
        targetInstanceId: activeVillain(state).instanceId,
      },
    );
    expect(targetedEvents(events)).toHaveLength(0);
    expect(mustInstance(after, identityOf(after)).statuses.tough).toBe(0);
  });

  // RRG 1.8 "Target" (p. 42): a target is chosen "for the duration of that ability's resolution"; ruling Oct 5, 2023
  // (Psionic Illusion): one ability resolution targets a character once, however many of its effects name it.
  it('one ability naming the hero in two effects, the second in a "then", targets it once', () => {
    const placed = playerCardIntoPlay(start(deps, ARROGANCE), MEDIC.id);
    const { events } = run(placed.state, deps, use(placed.state, MEDIC.id, MEDIC_ACTION.ref.id));
    const ids = targetings(events).map((e) => e.type === "triggerEvent" && e.event);
    expect(ids).toHaveLength(1);
    expect(ids[0]).toMatchObject({ targetId: identityOf(placed.state) });
  });

  it('a chosen target named again by a fixed ref in a "then" is targeted once', () => {
    const placed = playerCardIntoPlay(start(deps, ARROGANCE), PAL.id);
    const { events } = run(placed.state, deps, use(placed.state, PAL.id, PAL_ACTION.ref.id));
    expect(targetings(events)).toHaveLength(1);
  });

  // RRG 1.8 "Target" (p. 42) and "You, Your" (p. 49): "your hero" on another card's ability is directed at that hero.
  it('another friendly character\'s Action naming "your hero" targets it', () => {
    const placed = playerCardIntoPlay(start(deps, ARROGANCE), NURSE.id);
    const { state: after, events } = run(placed.state, deps, use(placed.state, NURSE.id, NURSE_ACTION.ref.id));
    expect(targetings(events)).toHaveLength(1);
    expect(mustInstance(after, identityOf(after)).statuses.tough).toBe(1);
  });

  it("nothing is pushed while no ability listens", () => {
    const { state: after, events } = playFree(start(quietDeps), quietDeps, POKE_OTHER.id, P2);
    expect(targetedEvents(events)).toHaveLength(0);
    expect(mustInstance(after, identityOf(after)).damage).toBe(1);
  });
});

// RRG 1.8 "Target" (p. 42): a character a share of a divided or assigned effect is put on is a character the ability is
// directed at, so it is targeted, once per resolution, before that effect resolves ("Interrupt", p. 25).
describe("issue #1177: `targetChosen` from the choosers that split an effect among characters", () => {
  /** One point of a divide on each identity (P1's first), the default pick for any other choice. */
  const onePointEach = (state: GameState): readonly string[] => {
    const choice = state.pendingChoice;
    if (choice?.prompt.kind !== "divide") return defaultPick(state);
    return [mustPlayer(state, P1).identity.instanceId, mustPlayer(state, P2).identity.instanceId].map(
      (id) => `${id}#1`,
    );
  };

  it("divided damage: the interrupt resolves before the division, for the listening character only", () => {
    const placed = playerCardIntoPlay(start(deps, ARROGANCE), SPLITTER.id);
    const { state: after, events } = runPicking(
      placed.state,
      deps,
      onePointEach,
      use(placed.state, SPLITTER.id, SPLITTER_ACTION.ref.id),
    );
    // Only P1's identity is heard (Arrogance's filter); its tough status card took its share.
    expect(targetings(events).map((e) => e.type === "triggerEvent" && e.event)).toEqual([
      expect.objectContaining({ targetId: identityOf(after), abilityTiming: "action", performer: "other" }),
    ]);
    expect(mustInstance(after, identityOf(after))).toMatchObject({ damage: 0 });
    expect(mustInstance(after, identityOf(after)).statuses.tough).toBe(0);
    expect(mustInstance(after, mustPlayer(after, P2).identity.instanceId).damage).toBe(1);
  });

  it("assigned damage: the interrupt resolves before the assigned damage is dealt", () => {
    const placed = playerCardIntoPlay(start(deps, ARROGANCE), ASSIGNER.id);
    const { state: after, events } = run(placed.state, deps, use(placed.state, ASSIGNER.id, ASSIGNER_ACTION.ref.id));
    expect(targetings(events)).toHaveLength(1);
    // Both points were one damage event, which the tough status card prevented.
    expect(mustInstance(after, identityOf(after))).toMatchObject({ damage: 0 });
    expect(mustInstance(after, identityOf(after)).statuses.tough).toBe(0);
  });

  it("sequential assigned damage: targeted before its first share only", () => {
    const placed = playerCardIntoPlay(start(deps, ARROGANCE), PACER.id);
    const { state: after, events } = run(placed.state, deps, use(placed.state, PACER.id, PACER_ACTION.ref.id));
    expect(targetings(events)).toHaveLength(1);
    // The default pick deals 1 at a time: the first point hit the tough status card, the second landed.
    expect(mustInstance(after, identityOf(after))).toMatchObject({ damage: 1 });
    expect(mustInstance(after, identityOf(after)).statuses.tough).toBe(0);
  });

  it("a for-each whose passes act on the card targets each character as the set is fixed", () => {
    const placed = playerCardIntoPlay(start(deps, ARROGANCE), SWEEPER.id);
    const { state: after, events } = run(placed.state, deps, use(placed.state, SWEEPER.id, SWEEPER_ACTION.ref.id));
    expect(targetings(events)).toHaveLength(1);
    expect(mustInstance(after, identityOf(after))).toMatchObject({ damage: 0 });
  });

  // Push only when heard: a registry that listens for `targetChosen` but has no one in play to hear it leaves every
  // frame, event and log line as a registry with no listener at all.
  it.each([
    ["divide", SPLITTER, SPLITTER_ACTION],
    ["assignDamage", ASSIGNER, ASSIGNER_ACTION],
  ] as const)("%s with nobody hearing leaves the stack unchanged", (_name, ally, action) => {
    const game = (using: EngineDeps) => {
      const placed = playerCardIntoPlay(start(using), ally.id);
      return runPicking(placed.state, using, onePointEach, use(placed.state, ally.id, action.ref.id));
    };
    const quiet = game(quietDeps);
    const unheard = game(deps);
    expect(targetedEvents(unheard.events)).toHaveLength(0);
    expect(unheard.events).toEqual(quiet.events);
    expect(unheard.state).toEqual(quiet.state);
    expect(mustInstance(quiet.state, identityOf(quiet.state)).damage).toBeGreaterThan(0);
  });

  // Owner decision 2026-10-08, row 65: a cancelled "(attack)" ability's enemies are skipped (`attackTargetSkipped`) and
  // its "then" does not resolve. No card cancels the attack from inside the targeted window today, so the test cancels
  // it there by hand, as `cancelAbilityAttack` marks it.
  it("an attack cancelled in the targeted window skips the enemies given a share, and its 'then'", () => {
    const placed = start(deps, LOOKOUT);
    const given = giveCard(placed, P1, SCATTER.id);
    let session: GameSession = startSession(given.state);
    const events: GameEvent[] = [];
    const apply = (command: Command) => {
      const result = sessionApply(session, command, deps);
      if (!result.ok) throw new Error(result.error.message);
      session = result.session;
      events.push(...result.events);
    };
    let cancelled = false;
    const settle = () => {
      for (let guard = 0; session.state.pendingChoice; guard++) {
        if (guard > 50) throw new Error("choices did not settle");
        const inWindow = session.state.stack.some((f) => f.kind === "event" && f.event.kind === "targetChosen");
        if (inWindow && !cancelled) {
          cancelled = true;
          const stack = session.state.stack.map((f) =>
            f.kind === "effects" && f.abilityId === SCATTER_ACTION.ref.id
              ? { ...f, attackCancelled: true as const }
              : f,
          );
          session = { ...session, state: { ...session.state, stack } };
        }
        const choice = session.state.pendingChoice!;
        apply({
          type: "resolveChoice",
          playerId: choice.playerId,
          choiceId: choice.choiceId,
          selectedOptionIds: defaultPick(session.state),
        });
      }
    };
    apply({ type: "changeForm", playerId: P1 });
    settle();
    apply({ type: "playCard", playerId: P1, cardInstanceId: given.id, payment: [], attachToInstanceId: null });
    settle();
    const villain = activeVillain(session.state).instanceId;
    expect(cancelled).toBe(true);
    expect(mustInstance(session.state, villain).damage).toBe(0);
    expect(
      events
        .filter((e) => e.type === "attackTargetSkipped" && e.reason === "attackCancelled")
        .map((e) => e.type === "attackTargetSkipped" && e.targetInstanceId),
    ).toEqual([villain]);
    expect(events).toContainEqual({ type: "preThenUnresolved", cause: "attackCancelled" });
    expect(events.some((e) => e.type === "thenSkipped")).toBe(true);
  });
});

// RRG 1.8 "Target" (p. 42): a target is what an ability's effect is directed at; "Cost" (p. 13) keeps the cost apart
// from the effect. A cost written as the ability's leading effects (`costEffects`) targets nothing.
describe("issue #1177: an ability's cost written as effects raises no `targetChosen`", () => {
  it.each([
    ["unlabeled", TOLL, TOLL_ACTION],
    ["labeled", LABELED_TOLL, LABELED_TOLL_ACTION],
  ] as const)("%s: the cost's damage to the hero is not a targeting, the effect's heal is", (_name, ally, action) => {
    const placed = playerCardIntoPlay(start(deps, ARROGANCE), ally.id);
    const { state: after, events } = run(placed.state, deps, use(placed.state, ally.id, action.ref.id));
    // One targeting, for the heal; the tough status card it gave came after the cost's damage was dealt.
    expect(targetings(events)).toHaveLength(1);
    expect(mustInstance(after, identityOf(after))).toMatchObject({ damage: 0 });
    expect(mustInstance(after, identityOf(after)).statuses.tough).toBe(1);
  });
});
