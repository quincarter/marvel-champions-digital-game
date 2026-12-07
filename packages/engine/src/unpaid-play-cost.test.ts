/**
 * A played card whose cost an interrupt leaves unpaid as it is paid (issue #1235, gap 1), on synthetic cards shaped
 * like Gilgamesh (`hercules` 59025: "As an additional cost to play this card, … confuse your identity."): the ally,
 * support or upgrade does not enter play, is not played, and goes to its owner's discard pile; what was paid stays paid.
 *
 * Sources: RRG 1.8 "Initiating Abilities" (p. 24): the card is played and enters play at step 7, after the costs are
 * paid at step 5; "Cost" (p. 13–14): a cost not paid in full is not paid, and "the effect associated with the costs
 * does not occur". FFG ruling October 12, 2026 - Ruling 5: a cost that fails while it is paid (Defender of the Nine
 * Realms) "fizzles and it's discarded". The owner's decision on #1217: what was done while paying stays done.
 */

import { describe, expect, it } from "vitest";
import type { AbilityCost, EngineDeps } from "./abilities.js";
import type { Command } from "./commands.js";
import { applyCommand, replay, startSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { withoutAbandonedPlays } from "./plays-made.js";
import { cardsInPlay } from "./select.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { EffectSpec, TargetRef } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubEvent, stubResource, stubSupport, stubUpgrade } from "./testing/fixtures.js";
import { giveCard } from "./testing/scenario.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const yourIdentity: TargetRef = { kind: "identityOf", player: { kind: "controller" } };
const CONFUSE_YOURSELF: AbilityCost = { giveStatus: { status: "confused", to: yourIdentity } };
const additional = (id: string, cost: AbilityCost) =>
  stubAbility(id, { trigger: { kind: "constant", additionalCostToPlay: {} }, cost, effects: [] });
const counted = (counterType: string): EffectSpec => ({
  kind: "addCounters",
  target: { kind: "self" },
  counterType,
  amount: { kind: "const", value: 1 },
});

/** "Forced Interrupt: When a character would be given a confused status card, place 1 shield counter here instead." */
const SHIELD_INTERRUPT = stubAbility("unpaid-shield.forced-interrupt", {
  trigger: {
    kind: "interrupt",
    forced: true,
    would: true,
    on: { on: "statusBeingGiven", eventIs: { status: "confused" } },
  },
  effects: [{ kind: "replaceTriggeringEvent", with: [counted("shield")] }],
});
const SHIELD = stubSupport({ id: "unpaid-shield", cost: 0, abilities: [SHIELD_INTERRUPT.ref] });
/** "Response: After you play a card, place 1 played counter here." */
const WATCH_RESPONSE = stubAbility("unpaid-watch.response", {
  trigger: { kind: "response", forced: true, on: { on: "cardPlayed", playerIs: "controller" } },
  effects: [counted("played")],
});
const WATCH = stubSupport({ id: "unpaid-watch", cost: 0, abilities: [WATCH_RESPONSE.ref] });

const ALLY_COST = additional("unpaid-ally.constant", CONFUSE_YOURSELF);
const ALLY = stubAlly({ id: "unpaid-ally", cost: 0, atk: 2, thw: 2, hp: 4, abilities: [ALLY_COST.ref] });
const SUPPORT_COST = additional("unpaid-support.constant", CONFUSE_YOURSELF);
const SUPPORT = stubSupport({ id: "unpaid-support", cost: 0, abilities: [SUPPORT_COST.ref] });
const UPGRADE_COST = additional("unpaid-upgrade.constant", CONFUSE_YOURSELF);
const UPGRADE = stubUpgrade({ id: "unpaid-upgrade", cost: 0, abilities: [UPGRADE_COST.ref] });
/** "As an additional cost to play this card, take 1 damage." */
const HURT_COST = additional("unpaid-hurt.constant", { damageSelf: 1 });
const HURT = stubAlly({ id: "unpaid-hurt", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [HURT_COST.ref] });

/** "Forced Interrupt: When your identity would take damage, prevent all of it." */
const GUARD_INTERRUPT = stubAbility("unpaid-guard.interrupt", {
  trigger: {
    kind: "interrupt",
    forced: true,
    on: { on: "dealDamage", targetIs: { categories: ["identity"], controller: "you" } },
  },
  effects: [{ kind: "preventDamage" }],
});
const GUARD = stubSupport({ id: "unpaid-guard", cost: 0, abilities: [GUARD_INTERRUPT.ref] });

/** An event: "As an additional cost to play this card, confuse your identity. Action: Stun your hero." */
const EVENT_COST = additional("unpaid-event.constant", CONFUSE_YOURSELF);
const EVENT_ACTION = stubAbility("unpaid-event.action", {
  trigger: { kind: "action" },
  effects: [{ kind: "giveStatus", target: yourIdentity, status: "stunned" }],
});
const EVENT = stubEvent({ id: "unpaid-event", cost: 0, abilities: [EVENT_COST.ref, EVENT_ACTION.ref] });

/** The same event, cost 2, reading the types paid for it, so a wild paying for it is declared. */
const TYPED_COST = additional("unpaid-typed.constant", CONFUSE_YOURSELF);
const TYPED_ACTION = stubAbility("unpaid-typed.action", {
  trigger: { kind: "action" },
  readsPaidTypes: { atLeast: 2 },
  effects: [{ kind: "giveStatus", target: yourIdentity, status: "stunned" }],
});
const TYPED = stubEvent({ id: "unpaid-typed", cost: 2, abilities: [TYPED_COST.ref, TYPED_ACTION.ref] });
/** "Resource: Exhaust this card → generate a [wild] resource." */
const BATTERY_RESOURCE = stubAbility("unpaid-battery.resource", {
  trigger: { kind: "resource" },
  cost: { exhaustSelf: true },
  generates: { wild: 1 },
  effects: [],
});
const BATTERY = stubSupport({ id: "unpaid-battery", cost: 0, abilities: [BATTERY_RESOURCE.ref] });
const MENTAL = stubResource({ id: "unpaid-mental", icons: 1, produces: { mental: 1 } });

const deps: EngineDeps = depsOf(
  TYPED_COST,
  TYPED_ACTION,
  BATTERY_RESOURCE,
  EVENT_COST,
  EVENT_ACTION,
  SHIELD_INTERRUPT,
  WATCH_RESPONSE,
  GUARD_INTERRUPT,
  ALLY_COST,
  SUPPORT_COST,
  UPGRADE_COST,
  HURT_COST,
);
const CARDS = [SHIELD, WATCH, GUARD, ALLY, SUPPORT, UPGRADE, HURT, EVENT, TYPED, BATTERY, MENTAL];

function table(shielded: boolean) {
  const start = gameAtFirstTurn({ cards: CARDS, deps, deck: CARDS.map((c) => c.id) });
  const watch = playerCardIntoPlay(start, WATCH.id);
  if (!shielded) return { state: watch.state, watch: watch.id };
  return { state: playerCardIntoPlay(watch.state, SHIELD.id).state, watch: watch.id };
}
const play = (id: InstanceId): Command => ({
  type: "playCard",
  playerId: P1,
  cardInstanceId: id,
  payment: [],
  attachToInstanceId: null,
});
function run(state: GameState, command: Command): GameState {
  const { session } = driveSession(startSession(state), deps, [command]);
  const replayed = replay(session.log, deps);
  expect(replayed.ok && replayed.state).toEqual(session.state);
  return session.state;
}
const hero = (state: GameState) => mustInstance(state, mustPlayer(state, P1).identity.instanceId);

describe("a played non-event card whose additional cost is left unpaid (#1235)", () => {
  for (const card of [ALLY, SUPPORT, UPGRADE]) {
    it(`${card.type}: the confused card replaced, it does not enter play, is not played and is discarded`, () => {
      const t = table(true);
      const given = giveCard(t.state, P1, card.id);
      const after = run(given.state, play(given.id));
      expect(hero(after).statuses.confused).toBe(0);
      expect(cardsInPlay(after)).not.toContain(given.id);
      expect(mustPlayer(after, P1).discard).toContain(given.id);
      expect(mustInstance(after, given.id).controllerId).toBe(P1);
      expect(mustInstance(after, t.watch).counters["played"] ?? 0).toBe(0);
      // Not played: it counts toward no "Max N per round" and is in no play history (#1248 review).
      expect(after.playedThisRound[card.name] ?? 0).toBe(0);
      expect(after.playedByPlayerThisPhase?.[P1] ?? []).not.toContain(given.id);
      expect(after.playedInOrderThisRound?.[P1] ?? []).not.toContain(given.id);
      expect(after.playedThisTurn?.[P1] ?? []).not.toContain(given.id);
    });
  }

  it("an event: the confused card replaced, its effect does not resolve, it is not played and is discarded", () => {
    for (const shielded of [true, false]) {
      const t = table(shielded);
      const given = giveCard(t.state, P1, EVENT.id);
      const after = run(given.state, play(given.id));
      expect(hero(after).statuses.confused).toBe(shielded ? 0 : 1);
      expect(hero(after).statuses.stunned).toBe(shielded ? 0 : 1);
      expect(mustPlayer(after, P1).discard).toContain(given.id);
      expect(mustInstance(after, t.watch).counters["played"] ?? 0).toBe(shielded ? 0 : 1);
    }
  });

  it("an abandoned play never asks for its wilds to be declared (#1248 review)", () => {
    const t = table(true);
    const battery = playerCardIntoPlay(t.state, BATTERY.id);
    const mental = giveCard(battery.state, P1, MENTAL.id);
    const given = giveCard(mental.state, P1, TYPED.id);
    const applied = applyCommand(
      given.state,
      {
        type: "playCard",
        playerId: P1,
        cardInstanceId: given.id,
        payment: [{ ability: { instanceId: battery.id, abilityId: BATTERY_RESOURCE.ref.id } }, { fromHand: mental.id }],
        attachToInstanceId: null,
      } as Command,
      deps,
    );
    if (!applied.ok) throw new Error(applied.error.message);
    expect(applied.state.pendingChoice?.prompt.kind).not.toBe("declareWildTypes");
    expect(mustPlayer(applied.state, P1).discard).toContain(given.id);
    expect(hero(applied.state).statuses.stunned).toBe(0);
  });

  it("unreplaced, the cost is paid and the card enters play and is played", () => {
    const t = table(false);
    const given = giveCard(t.state, P1, ALLY.id);
    const after = run(given.state, play(given.id));
    expect(hero(after).statuses.confused).toBe(1);
    expect(cardsInPlay(after)).toContain(given.id);
    expect(mustInstance(after, t.watch).counters["played"]).toBe(1);
  });

  it("a damage cost an interrupt prevents as it is paid leaves the ally out of play; unprevented, it enters", () => {
    for (const guarded of [true, false]) {
      const t = table(false);
      const state = guarded ? playerCardIntoPlay(t.state, GUARD.id).state : t.state;
      const given = giveCard(state, P1, HURT.id);
      const after = run(given.state, play(given.id));
      expect(cardsInPlay(after).includes(given.id)).toBe(!guarded);
      expect(mustPlayer(after, P1).discard.includes(given.id)).toBe(guarded);
      expect(hero(after).damage).toBe(guarded ? 0 : 1);
    }
  });
});

describe("the log of an abandoned play (#1235)", () => {
  const eventsOf = (shielded: boolean) => {
    const t = table(shielded);
    const given = giveCard(t.state, P1, ALLY.id);
    const { events } = driveSession(startSession(given.state), deps, [play(given.id)]);
    const mine = events.filter(
      (e) => (e.type === "cardPlayed" || e.type === "playCostNotPaid") && e.instanceId === given.id,
    );
    return { events, mine: mine.map((e) => e.type), id: given.id };
  };

  it("keeps the attempt's cardPlayed, then playCostNotPaid; read through withoutAbandonedPlays, no play is left", () => {
    const { events, mine, id } = eventsOf(true);
    expect(mine).toEqual(["cardPlayed", "playCostNotPaid"]);
    const read = withoutAbandonedPlays(events);
    expect(read.some((e) => e.type === "cardPlayed" && e.instanceId === id)).toBe(false);
    expect(read).toHaveLength(events.length - 1);
  });

  it("a paid play logs cardPlayed before its cost's status card, and withoutAbandonedPlays leaves the log as it is", () => {
    const { events, mine } = eventsOf(false);
    expect(mine).toEqual(["cardPlayed"]);
    const at = (type: string) => events.findIndex((e) => e.type === type);
    expect(at("cardPlayed")).toBeGreaterThanOrEqual(0);
    expect(at("cardPlayed")).toBeLessThan(at("statusGiven"));
    expect(withoutAbandonedPlays(events)).toEqual(events);
  });
});
