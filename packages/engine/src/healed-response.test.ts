/**
 * Issue #1165: "after X heals N or more damage" (`on.healed`, a response to `healDamage` reading its `amount` result)
 * hears every healing, a basic recovery's included. Synthetic card shaped like community pack `the-thing-dh`'s
 * Ever-Lovin' Blue-Eyed Thing ("Response: After Ben Grimm heals 4 or more damage, give him a tough status card"), on a
 * support so the stub hero can hold it.
 *
 * Sources: RRG 1.8 "Recover, Recovery" (p. 36): the alter-ego heals damage equal to its REC; "Heal" (p. 22): healing
 * removes damage the character has sustained, so a heal on a character with less damage heals only what it had.
 * "Triggering Condition" (p. 45): the recovery and its healing share one response window.
 */

import { describe, expect, it } from "vitest";
import type { AbilityDefinition } from "./abilities.js";
import type { Command } from "./commands.js";
import { replay, startSession } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId } from "./ids.js";
import { characterProfile, mustInstance, mustPlayer } from "./query.js";
import type { EffectSpec } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubEvent, stubSupport } from "./testing/fixtures.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay, playFree } from "./testing/wave3.js";

const def = (definition: AbilityDefinition) => definition;
const n = (value: number) => ({ kind: "const", value }) as const;
const yourIdentity = { kind: "identityOf", player: { kind: "controller" } } as const;

/**
 * What `response(after.healed(YOUR_IDENTITY, { atLeast: 4 }), giveTough(yourIdentity))` compiles to, made forced here
 * so the driver uses it without a choice (the trigger is what is under test).
 */
const THING_RESPONSE = stubAbility(
  "thing.response",
  def({
    trigger: {
      kind: "response",
      forced: true,
      on: {
        on: "healDamage",
        targetIs: { categories: ["identity"], controller: "you" },
        requireResults: { amount: 4 },
      },
    },
    effects: [{ kind: "giveStatus", target: yourIdentity, status: "tough" }],
  }),
);
const THING = stubSupport({ id: "thing", cost: 0, abilities: [THING_RESPONSE.ref] });
/** "Your identity gets +1 REC": the stub hero's REC 3 becomes 4. */
const REC_UP = stubAbility(
  "recup.constant",
  def({
    trigger: {
      kind: "constant",
      modifiers: [{ stat: "rec", amount: 1, target: { categories: ["identity"], controller: "you" } }],
    },
    effects: [],
  }),
);
const BRACE = stubSupport({ id: "brace", cost: 0, abilities: [REC_UP.ref] });
/** "After you make a basic recovery, …" (Sidekick's shape, `aoa` 45015): a counter on your identity. */
const RECOVERED_RESPONSE = stubAbility(
  "recovered.response",
  def({
    trigger: { kind: "response", forced: true, on: { on: "basicRecovery", playerIs: "controller" } },
    effects: [
      { kind: "addCounters", target: yourIdentity, counterType: "recovered", amount: n(1) } satisfies EffectSpec,
    ],
  }),
);
const RECOVERED = stubSupport({ id: "recovered", cost: 0, abilities: [RECOVERED_RESPONSE.ref] });
const heal = (id: string, target: Extract<EffectSpec, { kind: "heal" }>["target"]) => {
  const ability = stubAbility(
    `${id}.action`,
    def({ trigger: { kind: "action" }, effects: [{ kind: "heal", target, amount: n(4) }] }),
  );
  return { ability, card: stubEvent({ id, cost: 0, abilities: [ability.ref] }) };
};
/** "Heal 4 damage from your identity." */
const MEND = heal("mend", yourIdentity);
/** "Heal 4 damage from 'buddy'." */
const MEND_ALLY = heal("mendally", { kind: "named", name: "buddy" });
const BUDDY = stubAlly({ id: "buddy", cost: 0, atk: 1, thw: 1, hp: 8 });

const CARDS = [THING, BRACE, RECOVERED, MEND.card, MEND_ALLY.card, BUDDY];
const deps = depsOf(THING_RESPONSE, REC_UP, RECOVERED_RESPONSE, MEND.ability, MEND_ALLY.ability);
const recover: Command = { type: "basicRecover", playerId: P1 };
const identityOf = (state: GameState) => mustPlayer(state, P1).identity.instanceId;
const toughOf = (state: GameState) => mustInstance(state, identityOf(state)).statuses.tough;
const withDamage = (state: GameState, id: InstanceId, damage: number): GameState => ({
  ...state,
  instances: { ...state.instances, [id]: { ...mustInstance(state, id), damage } },
});

/** P1's alter-ego with `damage` damage and the given supports in play. */
function start(damage: number, ...supports: readonly (typeof THING)[]): GameState {
  let state = gameAtFirstTurn({ cards: CARDS, deps, deck: CARDS.map((card) => card.id) });
  for (const support of supports) state = playerCardIntoPlay(state, support.id).state;
  expect(mustPlayer(state, P1).identity.form).toBe("alterEgo");
  return withDamage(state, identityOf(state), damage);
}

/** One basic recovery, settled, with the log replayed to the same state. */
function run(state: GameState) {
  const driven = driveSession(startSession(state), deps, [recover]);
  const replayed = replay(driven.session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(driven.session.state);
  return { state: driven.session.state, events: driven.events };
}

const healed = (events: readonly GameEvent[]) => events.flatMap((e) => (e.type === "damageHealed" ? [e.amount] : []));

describe("issue #1165: `on.healed` hears a basic recovery and a heal effect", () => {
  it("a recovery that heals 4 gives the tough status card", () => {
    const state = start(5, THING, BRACE);
    expect(characterProfile(state, identityOf(state), deps)?.rec).toBe(4);
    const { state: after, events } = run(state);
    expect(healed(events)).toEqual([4]);
    expect(mustInstance(after, identityOf(after))).toMatchObject({ damage: 1, exhausted: true });
    expect(toughOf(after)).toBe(1);
    // The healing resolved as a `healDamage` event carrying what it healed.
    expect(
      events.some(
        (e) =>
          e.type === "triggerEvent" &&
          e.phase === "resolved" &&
          e.event.kind === "healDamage" &&
          e.event.results?.amount === 4,
      ),
    ).toBe(true);
  });

  it("a recovery of REC 4 that heals only 3 (3 damage on him) does not", () => {
    const { state: after, events } = run(start(3, THING, BRACE));
    expect(healed(events)).toEqual([3]);
    expect(mustInstance(after, identityOf(after)).damage).toBe(0);
    expect(toughOf(after)).toBe(0);
  });

  it("a recovery of REC 3 is not heard as healing 4", () => {
    const { state: after, events } = run(start(5, THING));
    expect(healed(events)).toEqual([3]);
    expect(toughOf(after)).toBe(0);
    // Unheard healing heals at once: no `healDamage` frame for a REC that cannot reach 4.
    expect(events.some((e) => e.type === "triggerEvent" && e.event.kind === "healDamage")).toBe(false);
  });

  it("the healing shares the recovery's response window: 'after you recover' still answers once", () => {
    const { state: after, events } = run(start(5, THING, BRACE, RECOVERED));
    expect(healed(events)).toEqual([4]);
    expect(toughOf(after)).toBe(1);
    expect(mustInstance(after, identityOf(after)).counters["recovered"]).toBe(1);
  });

  it("a heal 4 effect on your identity gives the tough status card", () => {
    let state = start(6, THING);
    state = withDamage(state, identityOf(state), 6);
    const { state: after, events } = playFree(state, deps, MEND.card.id);
    expect(healed(events)).toEqual([4]);
    expect(mustInstance(after, identityOf(after)).damage).toBe(2);
    expect(toughOf(after)).toBe(1);
  });

  it("healing an ally 4 does not", () => {
    const placed = playerCardIntoPlay(start(6, THING), BUDDY.id);
    const state = withDamage(placed.state, placed.id, 5);
    const { state: after, events } = playFree(state, deps, MEND_ALLY.card.id);
    expect(healed(events)).toEqual([4]);
    expect(mustInstance(after, placed.id).damage).toBe(1);
    expect(toughOf(after)).toBe(0);
  });
});
