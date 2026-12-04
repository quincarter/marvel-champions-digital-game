/**
 * Issue #1165: "after X heals N or more damage" (`on.healed`, a response to `healDamage` reading its `amount` result)
 * hears every healing, a basic recovery's included. Synthetic card shaped like community pack `the-thing-dh`'s
 * Ever-Lovin' Blue-Eyed Thing ("Response: After Ben Grimm heals 4 or more damage, give him a tough status card"), on a
 * support so the stub hero can hold it.
 *
 * Sources: RRG 1.8 "Recover, Recovery" (p. 36): the alter-ego heals damage equal to its REC; "Heal" (p. 22): healing
 * removes damage the character has sustained, so a heal on a character with less damage heals only what it had.
 * "Triggering Condition" (p. 45): the recovery and its healing share one response window. `byYou` ("After **you** heal"):
 * only healing the Thing's controller does, their recovery or a heal effect they resolve, is heard; another player's
 * heal on the same identity and an encounter card's are not (RRG 1.8 "You, Your", p. 49; "Heal", p. 22), unless the
 * encounter card heals "you" (p. 49: the player resolving it performs it on their identity).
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
import { stubAlly, stubAttachment, stubEnvironment, stubEvent, stubSupport } from "./testing/fixtures.js";
import { TREACHERY } from "./testing/scenario.js";
import {
  copiesOf,
  encounterCardInVillainArea,
  gameAtFirstTurn,
  P1,
  P2,
  playerCardIntoPlay,
  playFree,
} from "./testing/wave3.js";

const def = (definition: AbilityDefinition) => definition;
const n = (value: number) => ({ kind: "const", value }) as const;
const yourIdentity = { kind: "identityOf", player: { kind: "controller" } } as const;

/**
 * What `response(after.healed(YOUR_IDENTITY, { atLeast: 4, byYou: true }), giveTough(yourIdentity))` compiles to, made forced here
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
        playerIs: "controller",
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
/** "Heal 4 damage from each other player's identity": played by P2, it heals P1's. */
const MEND_OTHER = heal("mendother", { kind: "each", query: { categories: ["identity"], controller: "other" } });
/** An environment: "Forced Response: After a player makes a basic recovery, heal 4 damage from each identity." */
const SPRING_RESPONSE = stubAbility(
  "spring.response",
  def({
    trigger: { kind: "response", forced: true, on: { on: "basicRecovery" } },
    effects: [{ kind: "heal", target: { kind: "each", query: { categories: ["identity"] } }, amount: n(4) }],
  }),
);
const SPRING = stubEnvironment({ id: "spring", abilities: [SPRING_RESPONSE.ref] });

/** An encounter attachment on your identity: "Forced Response: After a card is played, heal 4 damage from attached identity." */
const SALVE_RESPONSE = stubAbility(
  "salve.response",
  def({
    trigger: { kind: "response", forced: true, on: { on: "cardPlayed" } },
    effects: [{ kind: "heal", target: { kind: "host" }, amount: n(4) }],
  }),
);
const SALVE = stubAttachment({ id: "salve", abilities: [SALVE_RESPONSE.ref] });
/** As the salve, but "you heal 4 damage" (`identityOf` the controller): the player resolving it heals. */
const BALM_RESPONSE = stubAbility(
  "balm.response",
  def({
    trigger: { kind: "response", forced: true, on: { on: "cardPlayed" } },
    effects: [{ kind: "heal", target: yourIdentity, amount: n(4) }],
  }),
);
const BALM = stubAttachment({ id: "balm", abilities: [BALM_RESPONSE.ref] });
/** A card to play that heals nothing. */
const PING_ACTION = stubAbility(
  "ping.action",
  def({
    trigger: { kind: "action" },
    effects: [{ kind: "addCounters", target: yourIdentity, counterType: "ping", amount: n(1) }],
  }),
);
const PING = stubEvent({ id: "ping", cost: 0, abilities: [PING_ACTION.ref] });

const CARDS = [THING, BRACE, RECOVERED, MEND.card, MEND_ALLY.card, BUDDY, MEND_OTHER.card, SPRING, SALVE, BALM, PING];
const deps = depsOf(
  THING_RESPONSE,
  REC_UP,
  RECOVERED_RESPONSE,
  MEND.ability,
  MEND_ALLY.ability,
  MEND_OTHER.ability,
  SPRING_RESPONSE,
  SALVE_RESPONSE,
  BALM_RESPONSE,
  PING_ACTION,
);
const recover: Command = { type: "basicRecover", playerId: P1 };
const identityOf = (state: GameState) => mustPlayer(state, P1).identity.instanceId;
const toughOf = (state: GameState) => mustInstance(state, identityOf(state)).statuses.tough;
const withDamage = (state: GameState, id: InstanceId, damage: number): GameState => ({
  ...state,
  instances: { ...state.instances, [id]: { ...mustInstance(state, id), damage } },
});

const PLAYER_CARDS = [THING, BRACE, RECOVERED, MEND.card, MEND_ALLY.card, BUDDY, MEND_OTHER.card, PING];

/** P1's alter-ego with `damage` damage and the given supports in play (P1 only). */
function start(damage: number, ...supports: readonly (typeof THING)[]): GameState {
  return startWith(1, damage, ...supports);
}

/** As `start`, with `players` seats; P1 holds the supports. */
function startWith(players: 1 | 2, damage: number, ...supports: readonly (typeof THING)[]): GameState {
  let state = gameAtFirstTurn({
    cards: CARDS,
    deps,
    players,
    deck: PLAYER_CARDS.map((card) => card.id),
    encounter: [SPRING.id, SALVE.id, BALM.id, ...copiesOf(TREACHERY.id, 30)],
  });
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

describe("issue #1165: `on.healed` `byYou` hears only the healing its controller does (2 players)", () => {
  it("your basic recovery that heals 4 gives the tough status card", () => {
    const { state: after, events } = run(startWith(2, 5, THING, BRACE));
    expect(healed(events)).toEqual([4]);
    expect(toughOf(after)).toBe(1);
    // The recovery's healing names the recovering player.
    expect(
      events.some((e) => e.type === "triggerEvent" && e.event.kind === "healDamage" && e.event.playerId === P1),
    ).toBe(true);
  });

  it("another player's heal 4 on your identity does not", () => {
    const state = startWith(2, 6, THING);
    const { state: after, events } = playFree(state, deps, MEND_OTHER.card.id, P2);
    expect(healed(events)).toEqual([4]);
    expect(mustInstance(after, identityOf(after)).damage).toBe(2);
    expect(toughOf(after)).toBe(0);
  });

  it("your own heal 4 card on your identity does", () => {
    const { state: after, events } = playFree(startWith(2, 6, THING), deps, MEND.card.id);
    expect(healed(events)).toEqual([4]);
    expect(toughOf(after)).toBe(1);
  });

  it("an encounter card's heal 4 on your identity does not", () => {
    // REC 3 heals 3 (not enough), then the environment heals 4: no player heals that 4.
    const placed = encounterCardInVillainArea(startWith(2, 10, THING), SPRING.id);
    const { state: after, events } = run(placed.state);
    expect(healed(events)).toEqual(expect.arrayContaining([3, 4]));
    expect(mustInstance(after, identityOf(after)).damage).toBe(3);
    expect(toughOf(after)).toBe(0);
  });
});

/** P1's alter-ego with 6 damage, the Thing in play and the encounter attachment `card` on P1's identity. */
function attachedToYou(card: typeof SALVE): GameState {
  const placed = encounterCardInVillainArea(startWith(1, 6, THING), card.id);
  const host = identityOf(placed.state);
  return {
    ...placed.state,
    villainArea: placed.state.villainArea.filter((id) => id !== placed.id),
    instances: {
      ...placed.state.instances,
      [placed.id]: { ...mustInstance(placed.state, placed.id), attachedTo: host },
      [host]: { ...mustInstance(placed.state, host), attachments: [placed.id] },
    },
  };
}

describe("issue #1165 review: an encounter card's healing is no player's", () => {
  it("an encounter attachment healing its attached identity 4 does not fire `byYou`", () => {
    const { state: after, events } = playFree(attachedToYou(SALVE), deps, PING.id);
    expect(healed(events)).toEqual([4]);
    expect(mustInstance(after, identityOf(after)).damage).toBe(2);
    expect(toughOf(after)).toBe(0);
  });

  it('an encounter card that heals "you" is you healing (RRG 1.8 "You, Your", p. 49): `byYou` fires', () => {
    const { state: after, events } = playFree(attachedToYou(BALM), deps, PING.id);
    expect(healed(events)).toEqual([4]);
    expect(toughOf(after)).toBe(1);
  });
});
