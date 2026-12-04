/**
 * Issue #1175: `cardPaidFor`, raised once a card's costs are paid and before it resolves, and `EventPattern.paidUsing`.
 * Synthetic cards shaped like community pack `namor-ody`'s Neptune's Trident ("Response: After you pay for an event
 * using a [energy] resource, …"), whose response can change how that event resolves.
 *
 * Sources: RRG 1.8 "Initiating Abilities" (p. 24): costs are paid at step 5, the card commences being played at step 6
 * and resolves at step 7; a response "may be initiated immediately after that triggering condition becomes true".
 * "Wild Resource" (p. 48); "Cost" (p. 13) and FAQ "Unstoppable Force (#6)" (p. 60): a cost of 0 takes nothing.
 */

import { flat, type CardId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { EngineDeps } from "./abilities.js";
import type { Command } from "./commands.js";
import { replay } from "./engine.js";
import type { GameEvent } from "./events.js";
import { playerId, type InstanceId } from "./ids.js";
import { mustInstance, mustPlayer } from "./query.js";
import { createGame } from "./setup.js";
import type { TargetRef } from "./spec.js";
import type { GameState } from "./state.js";
import { EMPTY_POOL, paidSetOptionId, wildTypeOptionId, type ResourcePool } from "./resources.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { runCommands, runCommandsPicking } from "./testing/drive.js";
import { stubEvent, stubMainScheme, stubSupport, stubTreachery, stubVillain } from "./testing/fixtures.js";
import { DEFAULT_CARDS, DEFAULT_DECK, giveCard, HERO, seatIdentities } from "./testing/scenario.js";

const p1 = playerId("p1");
const yourIdentity: TargetRef = { kind: "identityOf", player: { kind: "controller" } };
const villainRef: TargetRef = { kind: "villain" };
const copies = (id: CardId, n: number): readonly CardId[] => Array.from({ length: n }, () => id);

const BLANK = stubTreachery({ id: "blank", boostIcons: 0 });
const QUIET_VILLAIN = stubVillain({ id: "quiet", stages: [{ hp: flat(50), atk: 0, sch: 0 }] });
const LONG_SCHEME = stubMainScheme({
  id: "long",
  stages: [{ startingThreat: flat(0), targetThreat: flat(99), acceleration: flat(0) }],
});

/**
 * "After you pay for an event using a [energy] resource, place 1 'deep' counter on your identity": what
 * `response(on.youPaidFor(query("event"), { using: "energy" }), …)` compiles to, forced so the driver uses it.
 */
const TRIDENT_RESPONSE = stubAbility("trident.response", {
  trigger: {
    kind: "response",
    forced: true,
    on: { on: "cardPaidFor", playerIs: "controller", targetIs: { categories: ["event"] }, paidUsing: "energy" },
  },
  effects: [{ kind: "addCounters", target: yourIdentity, counterType: "deep", amount: { kind: "const", value: 1 } }],
});
const TRIDENT = stubSupport({ id: "trident", cost: 0, abilities: [TRIDENT_RESPONSE.ref] });

/** "When you play an event, place 1 'seen' counter on your identity": the play's interrupt window (step 6). */
const WATCHER_INTERRUPT = stubAbility("watcher.interrupt", {
  trigger: {
    kind: "interrupt",
    forced: true,
    on: { on: "cardBeingPlayed", playerIs: "controller", targetIs: { categories: ["event"] } },
  },
  effects: [{ kind: "addCounters", target: yourIdentity, counterType: "seen", amount: { kind: "const", value: 1 } }],
});
const WATCHER = stubSupport({ id: "watcher", cost: 0, abilities: [WATCHER_INTERRUPT.ref] });

/** A cost-1 event dealing the villain damage equal to the 'deep' counters on your identity: the response's effect. */
const PLUNGE_ACTION = stubAbility("plunge.action", {
  trigger: { kind: "action" },
  effects: [
    { kind: "dealDamage", target: villainRef, amount: { kind: "counters", of: yourIdentity, counterType: "deep" } },
  ],
});
const PLUNGE = stubEvent({ id: "plunge", cost: 1, abilities: [PLUNGE_ACTION.ref] });
/** The same at cost 0. */
const FREE_PLUNGE = stubEvent({ id: "free-plunge", cost: 0, abilities: [PLUNGE_ACTION.ref] });
/** A cost-1 support: not an event. */
const GADGET = stubSupport({ id: "gadget", cost: 1 });

const ENERGY = stubEvent({ id: "energy-card", cost: 9, resourceIcons: { energy: 1 } });
const PHYSICAL = stubEvent({ id: "physical-card", cost: 9, resourceIcons: { physical: 1 } });
const WILD = stubEvent({ id: "wild-card", cost: 9, resourceIcons: { wild: 1 } });
/** One card generating a [physical] and an [energy] resource: a cost of 1 paid with it overpays by one. */
const DOUBLE = stubEvent({ id: "double-card", cost: 9, resourceIcons: { physical: 1, energy: 1 } });

const deps: EngineDeps = depsOf(TRIDENT_RESPONSE, WATCHER_INTERRUPT, PLUNGE_ACTION);
const PLAYER_CARDS = [TRIDENT, WATCHER, PLUNGE, FREE_PLUNGE, GADGET, ENERGY, PHYSICAL, WILD, DOUBLE];

function game(): GameState {
  const identities = seatIdentities(HERO, 1);
  const result = createGame(
    {
      seed: 4,
      cards: [...DEFAULT_CARDS, QUIET_VILLAIN, LONG_SCHEME, BLANK, ...PLAYER_CARDS, ...identities],
      villainCardId: QUIET_VILLAIN.id,
      mainSchemeCardId: LONG_SCHEME.id,
      encounterDeck: copies(BLANK.id, 16),
      includeIdentitySets: false,
      players: identities.map((identity) => ({
        identityCardId: identity.id,
        deck: [...DEFAULT_DECK, ...PLAYER_CARDS.map((card) => card.id)],
      })),
    },
    deps,
  );
  if (!result.ok) throw new Error(result.error.message);
  return runCommands(result.state, deps).state;
}

const playCard = (id: InstanceId, payment: readonly InstanceId[] = []): Command => ({
  type: "playCard",
  playerId: p1,
  cardInstanceId: id,
  payment: payment.map((fromHand) => ({ fromHand })),
  attachToInstanceId: null,
});

/**
 * Puts `supports` into play, then plays `card` paid for with one card of each of `payWith`, answering choices with
 * `pick` (the driver's default when absent); the log replays.
 */
function play(
  supports: readonly CardId[],
  card: CardId,
  payWith: readonly CardId[],
  pick?: (state: GameState) => readonly string[],
) {
  let state = game();
  for (const support of supports) {
    const given = giveCard(state, p1, support);
    state = runCommands(given.state, deps, playCard(given.id)).state;
  }
  const played = giveCard(state, p1, card);
  state = played.state;
  const payment: InstanceId[] = [];
  for (const resource of payWith) {
    const given = giveCard(state, p1, resource, [played.id, ...payment]);
    state = given.state;
    payment.push(given.id);
  }
  const command = playCard(played.id, payment);
  const {
    state: after,
    events,
    session,
  } = pick ? runCommandsPicking(state, deps, pick, command) : runCommands(state, deps, command);
  const replayed = replay(session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(after);
  const identity = mustInstance(after, mustPlayer(after, p1).identity.instanceId);
  const villainDamage = mustInstance(after, after.villains[0]?.instanceId as InstanceId).damage;
  return { state: after, events, identity, villainDamage };
}

/**
 * Answers a `choosePaidResources` choice with `paid` and a `declareWildTypes` choice with `wildAs` for the one wild,
 * and records which prompts were asked; any other choice gets its first option.
 */
const picking = (answers: { paid?: Partial<ResourcePool>; wildAs?: "energy" | "physical" }) => {
  const asked: string[] = [];
  const pick = (state: GameState): readonly string[] => {
    const choice = state.pendingChoice;
    if (!choice) return [];
    asked.push(choice.prompt.kind);
    if (choice.prompt.kind === "choosePaidResources" && answers.paid) {
      return [paidSetOptionId({ ...EMPTY_POOL, ...answers.paid })];
    }
    if (choice.prompt.kind === "declareWildTypes" && answers.wildAs) return [wildTypeOptionId(0, answers.wildAs)];
    return choice.options[0] ? [choice.options[0].optionId] : [];
  };
  return { asked, pick };
};

const paidForEvents = (events: readonly GameEvent[]) =>
  events.flatMap((e) => (e.type === "triggerEvent" && e.event.kind === "cardPaidFor" ? [e] : []));

describe("issue #1175: `cardPaidFor` and `paidUsing`", () => {
  it("paid for an event using an [energy] resource: the response resolves before the event, which reads its effect", () => {
    const { events, identity, villainDamage } = play([TRIDENT.id], PLUNGE.id, [ENERGY.id]);
    expect(identity.counters["deep"]).toBe(1);
    // The event dealt damage equal to the counter the response placed: it was in place when the event resolved.
    expect(villainDamage).toBe(1);
    const paidFor = paidForEvents(events);
    expect(paidFor.map((e) => e.phase)).toContain("resolved");
    expect(paidFor[0]?.event).toMatchObject({ kind: "cardPaidFor", playerId: p1, paidTypes: ["energy"] });
  });

  it("a [wild] resource counts as [energy] (RRG 1.8 'Wild Resource', p. 48)", () => {
    const { identity, villainDamage } = play([TRIDENT.id], PLUNGE.id, [WILD.id]);
    expect(identity.counters["deep"]).toBe(1);
    expect(villainDamage).toBe(1);
  });

  it("paid with only a [physical] resource: not answered, so not even pushed", () => {
    const { events, identity, villainDamage } = play([TRIDENT.id], PLUNGE.id, [PHYSICAL.id]);
    expect(identity.counters["deep"] ?? 0).toBe(0);
    expect(villainDamage).toBe(0);
    expect(paidForEvents(events)).toEqual([]);
  });

  it("a cost of 0 overpaid with [energy] paid nothing for the event", () => {
    const { events, identity } = play([TRIDENT.id], FREE_PLUNGE.id, [ENERGY.id]);
    expect(identity.counters["deep"] ?? 0).toBe(0);
    expect(paidForEvents(events)).toEqual([]);
  });

  it("a support paid for with [energy] is not an event: not answered", () => {
    const { events, identity } = play([TRIDENT.id], GADGET.id, [ENERGY.id]);
    expect(identity.counters["deep"] ?? 0).toBe(0);
    expect(paidForEvents(events)).toEqual([]);
  });

  it("its window resolves before the play's 'when you play' interrupt window (step 5 before step 6)", () => {
    const { events, identity } = play([TRIDENT.id, WATCHER.id], PLUNGE.id, [ENERGY.id]);
    expect(identity.counters).toMatchObject({ deep: 1, seen: 1 });
    const index = (kind: string) =>
      events.findIndex((e) => e.type === "triggerEvent" && e.phase === "resolved" && e.event.kind === kind);
    expect(index("cardPaidFor")).toBeGreaterThanOrEqual(0);
    expect(index("cardPaidFor")).toBeLessThan(index("cardBeingPlayed"));
  });

  describe("overpaid with more than one type: only the resources that paid count (RRG 1.8 'Cost', p. 13)", () => {
    it("a [physical]+[energy] double for a cost of 1, [physical] named as paid: the [energy] was overpaid, no response", () => {
      const { asked, pick } = picking({ paid: { physical: 1 } });
      const { events, identity, villainDamage } = play([TRIDENT.id], PLUNGE.id, [DOUBLE.id], pick);
      expect(asked).toContain("choosePaidResources");
      expect(identity.counters["deep"] ?? 0).toBe(0);
      expect(villainDamage).toBe(0);
      expect(paidForEvents(events)).toEqual([]);
      expect(events.find((e) => e.type === "paidResourcesChosen")).toMatchObject({
        paidAs: { physical: 1, energy: 0 },
        overpaidAs: { physical: 0, energy: 1 },
      });
    });

    it("the same payment with [energy] named as paid: the response resolves", () => {
      const { asked, pick } = picking({ paid: { energy: 1 } });
      const { events, identity, villainDamage } = play([TRIDENT.id], PLUNGE.id, [DOUBLE.id], pick);
      expect(asked).toContain("choosePaidResources");
      expect(identity.counters["deep"]).toBe(1);
      expect(villainDamage).toBe(1);
      expect(paidForEvents(events)[0]?.event).toMatchObject({ kind: "cardPaidFor", paidTypes: ["energy"] });
    });

    it("without a `paidUsing` listener nobody is asked which resources paid", () => {
      const { asked, pick } = picking({});
      play([], PLUNGE.id, [DOUBLE.id], pick);
      expect(asked).toEqual([]);
    });
  });

  it("a [wild] resource declared as [physical] was not an [energy] resource: no response", () => {
    const declaredEnergy = picking({ wildAs: "energy" });
    const asEnergy = play([TRIDENT.id], PLUNGE.id, [WILD.id], declaredEnergy.pick);
    expect(declaredEnergy.asked).toContain("declareWildTypes");
    expect(asEnergy.identity.counters["deep"]).toBe(1);

    const declaredPhysical = picking({ wildAs: "physical" });
    const { events, identity } = play([TRIDENT.id], PLUNGE.id, [WILD.id], declaredPhysical.pick);
    expect(declaredPhysical.asked).toContain("declareWildTypes");
    expect(identity.counters["deep"] ?? 0).toBe(0);
    expect(paidForEvents(events)).toEqual([]);
  });

  it("with nothing listening, no `cardPaidFor` is pushed", () => {
    const { events, villainDamage } = play([], PLUNGE.id, [ENERGY.id]);
    expect(paidForEvents(events)).toEqual([]);
    expect(villainDamage).toBe(0);
  });
});
