/**
 * A status card given as a cost on a path where the cost is paid before (or apart from) the frame it pays for (issue
 * #1235, gap 2): a resource ability's cost, a play cost reduction's cost and a basic power's additional cost. Each card
 * now goes through its "would be given" window above what the cost pays for, so an interrupt can replace it (RRG 1.8
 * "Initiating Abilities", p. 24, step 5: interrupts to a cost resolve before it is paid). A reduction's card not given
 * leaves the play unpaid: the card is not played and is discarded (FFG ruling October 12, 2026 - Ruling 5; the owner's
 * decision on #1217). A basic power's leaves the power unmade (RRG 1.8 "Cost", p. 14). A resource ability's takes its
 * resources back out of the payment, which, left short and not covered, leaves the play unpaid (owner ruling B,
 * 2026-12-06; `resource-cost-shortfall.test.ts`).
 */

import { describe, expect, it } from "vitest";
import type { AbilityCost, EngineDeps } from "./abilities.js";
import type { Command, Payment } from "./commands.js";
import { applyCommand, replay, startSession } from "./engine.js";
import type { CardId } from "@mc/content";
import type { InstanceId } from "./ids.js";
import { activeVillain, mustInstance, mustPlayer } from "./query.js";
import { cardsInPlay } from "./select.js";
import type { EffectSpec, StatusName, TargetRef } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubSupport } from "./testing/fixtures.js";
import { giveCard } from "./testing/scenario.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const yourIdentity: TargetRef = { kind: "identityOf", player: { kind: "controller" } };
const give = (status: StatusName): AbilityCost => ({ giveStatus: { status, to: yourIdentity } });
const counted = (counterType: string): EffectSpec => ({
  kind: "addCounters",
  target: { kind: "self" },
  counterType,
  amount: { kind: "const", value: 1 },
});

/** "Forced Interrupt: When a character would be given a confused or stunned status card, place 1 shield counter here instead." */
const SHIELD_INTERRUPT = stubAbility("held-shield.forced-interrupt", {
  trigger: { kind: "interrupt", forced: true, would: true, on: { on: "statusBeingGiven" } },
  effects: [{ kind: "replaceTriggeringEvent", with: [counted("shield")] }],
});
const SHIELD = stubSupport({ id: "held-shield", cost: 0, abilities: [SHIELD_INTERRUPT.ref] });

/** "Resource: Confuse your hero → generate a [wild] resource." */
const SPARK_RESOURCE = stubAbility("held-spark.resource", {
  trigger: { kind: "resource" },
  cost: give("confused"),
  generates: { wild: 1 },
  effects: [],
});
const SPARK = stubSupport({ id: "held-spark", cost: 0, abilities: [SPARK_RESOURCE.ref] });

/** "Interrupt: When you play a card from your hand, confuse your hero → reduce the cost to play that card by 3." */
const CUT_REDUCTION = stubAbility("held-cut.reduction", {
  trigger: { kind: "interrupt", forced: false, on: { on: "cardBeingPlayed", playerIs: "controller" } },
  playCostReduction: { amount: 3, fromHand: true },
  cost: give("confused"),
  effects: [],
});
const CUT = stubSupport({ id: "held-cut", cost: 0, abilities: [CUT_REDUCTION.ref] });

/** "As an additional cost for this ally to make a basic attack, stun your hero." */
const BRUTE_COST = stubAbility("held-brute.constant", {
  trigger: { kind: "constant", basicPowerCosts: [{ power: "attack", cost: give("stunned") }] },
  effects: [],
});
const BRUTE = stubAlly({ id: "held-brute", cost: 0, atk: 2, thw: 1, hp: 3, abilities: [BRUTE_COST.ref] });
/** A cost-1 ally and a cost-3 ally, to pay for. */
const SQUIRE = stubAlly({ id: "held-squire", cost: 1, atk: 1, thw: 1, hp: 2 });
const KNIGHT = stubAlly({ id: "held-knight", cost: 3, atk: 1, thw: 1, hp: 2 });

/** "Forced Interrupt: When a character would be given a status card, place 1 heard counter here." (Replaces nothing.) */
const EAR_INTERRUPT = stubAbility("held-ear.forced-interrupt", {
  trigger: { kind: "interrupt", forced: true, would: true, on: { on: "statusBeingGiven" } },
  effects: [counted("heard")],
});
const EAR = stubSupport({ id: "held-ear", cost: 0, abilities: [EAR_INTERRUPT.ref] });
/** "Forced Interrupt: When your identity would take damage, prevent all of it." */
const GUARD_INTERRUPT = stubAbility("held-guard.interrupt", {
  trigger: {
    kind: "interrupt",
    forced: true,
    on: { on: "dealDamage", targetIs: { categories: ["identity"], controller: "you" } },
  },
  effects: [{ kind: "preventDamage" }],
});
const GUARD = stubSupport({ id: "held-guard", cost: 0, abilities: [GUARD_INTERRUPT.ref] });
/** A cost-3 ally: "As an additional cost to play this card, take 1 damage." */
const HURT_COST = stubAbility("held-hurt.constant", {
  trigger: { kind: "constant", additionalCostToPlay: {} },
  cost: { damageSelf: 1 },
  effects: [],
});
const HURT = stubAlly({ id: "held-hurt", cost: 3, atk: 1, thw: 1, hp: 3, abilities: [HURT_COST.ref] });

/** Two reductions: "Interrupt: When you play a card from your hand, exhaust your hero → reduce its cost by 1." */
const tired = (id: string) =>
  stubAbility(id, {
    trigger: { kind: "interrupt", forced: false, on: { on: "cardBeingPlayed", playerIs: "controller" } },
    playCostReduction: { amount: 1, fromHand: true },
    cost: { exhaustIdentity: true },
    effects: [],
  });
const TIRED_A = tired("held-tired-a.reduction");
const TIRED_B = tired("held-tired-b.reduction");
const TIRED_CARD_A = stubSupport({ id: "held-tired-a", cost: 0, abilities: [TIRED_A.ref] });
const TIRED_CARD_B = stubSupport({ id: "held-tired-b", cost: 0, abilities: [TIRED_B.ref] });
/** A cost-2 ally. */
const PAGE = stubAlly({ id: "held-page", cost: 2, atk: 1, thw: 1, hp: 2 });
/** A cost-1 ally: "As an additional cost to play this card, exhaust your hero." */
const WEARY_COST = stubAbility("held-weary.constant", {
  trigger: { kind: "constant", additionalCostToPlay: {} },
  cost: { exhaustIdentity: true },
  effects: [],
});
const WEARY = stubAlly({ id: "held-weary", cost: 1, atk: 1, thw: 1, hp: 2, abilities: [WEARY_COST.ref] });

/** "Resource: Exhaust this card → generate a [wild] resource." and "Interrupt: When you play a card from your hand,
 * exhaust this card → reduce its cost by 1." on one card. */
const DUAL_RESOURCE = stubAbility("held-dual.resource", {
  trigger: { kind: "resource" },
  cost: { exhaustSelf: true },
  generates: { wild: 1 },
  effects: [],
});
const DUAL_REDUCTION = stubAbility("held-dual.reduction", {
  trigger: { kind: "interrupt", forced: false, on: { on: "cardBeingPlayed", playerIs: "controller" } },
  playCostReduction: { amount: 1, fromHand: true },
  cost: { exhaustSelf: true },
  effects: [],
});
const DUAL = stubSupport({ id: "held-dual", cost: 0, abilities: [DUAL_RESOURCE.ref, DUAL_REDUCTION.ref] });

const deps: EngineDeps = depsOf(
  DUAL_RESOURCE,
  DUAL_REDUCTION,
  WEARY_COST,
  TIRED_A,
  TIRED_B,
  SHIELD_INTERRUPT,
  SPARK_RESOURCE,
  CUT_REDUCTION,
  BRUTE_COST,
  EAR_INTERRUPT,
  GUARD_INTERRUPT,
  HURT_COST,
);
const CARDS = [
  SHIELD,
  SPARK,
  CUT,
  BRUTE,
  SQUIRE,
  KNIGHT,
  EAR,
  GUARD,
  HURT,
  TIRED_CARD_A,
  TIRED_CARD_B,
  PAGE,
  WEARY,
  DUAL,
];

/** P1's first turn with `cards` in play (and the shield when asked) and only `inHand` in hand. */
function table(shielded: boolean, cards: readonly { readonly id: CardId }[], inHand: { readonly id: CardId }) {
  let state = gameAtFirstTurn({ cards: CARDS, deps, deck: CARDS.map((c) => c.id) });
  const placed: InstanceId[] = [];
  for (const card of [...cards, ...(shielded ? [SHIELD] : [])]) {
    const put = playerCardIntoPlay(state, card.id);
    state = put.state;
    placed.push(put.id);
  }
  const given = giveCard(state, P1, inHand.id);
  state = {
    ...given.state,
    players: given.state.players.map((p) => (p.playerId === P1 ? { ...p, hand: [given.id] } : p)),
  };
  return { state, placed, card: given.id, shield: shielded ? placed[placed.length - 1]! : null };
}
function run(state: GameState, command: Command): GameState {
  const { session } = driveSession(startSession(state), deps, [command]);
  const replayed = replay(session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(session.state);
  return session.state;
}
const hero = (state: GameState) => mustInstance(state, mustPlayer(state, P1).identity.instanceId);
const playWith = (card: InstanceId, payment: readonly Payment[], extra: Partial<Command> = {}): Command =>
  ({ type: "playCard", playerId: P1, cardInstanceId: card, payment, attachToInstanceId: null, ...extra }) as Command;

describe("a resource ability whose cost gives a status card (#1235)", () => {
  it("the card goes through its window before the card paid for; replaced, the payment falls short", () => {
    for (const shielded of [true, false]) {
      const t = table(shielded, [SPARK], SQUIRE);
      const use: Payment = { ability: { instanceId: t.placed[0]!, abilityId: SPARK_RESOURCE.ref.id } };
      const after = run(t.state, playWith(t.card, [use]));
      expect(hero(after).statuses.confused).toBe(shielded ? 0 : 1);
      if (t.shield) expect(mustInstance(after, t.shield).counters["shield"]).toBe(1);
      // Replaced, the ability's resource was not generated; nothing else pays, so the card is not played (#1235, B).
      expect(cardsInPlay(after).includes(t.card)).toBe(!shielded);
    }
  });
});

describe("a play cost reduction whose cost gives a status card (#1235)", () => {
  for (const shielded of [true, false]) {
    it(
      shielded ? "replaced in its window: the ally is not played and is discarded" : "given: the ally enters play",
      () => {
        const t = table(shielded, [CUT], KNIGHT);
        const command = playWith(t.card, [], {
          costReductionAbilities: [{ instanceId: t.placed[0]!, abilityId: CUT_REDUCTION.ref.id }],
        } as Partial<Command>);
        const after = run(t.state, command);
        expect(hero(after).statuses.confused).toBe(shielded ? 0 : 1);
        expect(cardsInPlay(after).includes(t.card)).toBe(!shielded);
        expect(mustPlayer(after, P1).discard.includes(t.card)).toBe(shielded);
      },
    );
  }
});

describe("a reduction's cost waiting in its window does not hide the card's own cost from the play (#1235)", () => {
  it("the card's own damage cost, prevented, still leaves the ally unplayed", () => {
    for (const heard of [false, true]) {
      const t = table(false, heard ? [CUT, GUARD, EAR] : [CUT, GUARD], HURT);
      const command = playWith(t.card, [], {
        costReductionAbilities: [{ instanceId: t.placed[0]!, abilityId: CUT_REDUCTION.ref.id }],
      } as Partial<Command>);
      const after = run(t.state, command);
      expect(hero(after).statuses.confused).toBe(1);
      expect(hero(after).damage).toBe(0);
      expect(cardsInPlay(after).includes(t.card)).toBe(false);
      expect(mustPlayer(after, P1).discard.includes(t.card)).toBe(true);
      if (heard) expect(mustInstance(after, t.placed[2]!).counters["heard"]).toBe(1);
    }
  });
});

describe("two cost reductions that would pay with one exhaust (#1248 review)", () => {
  it("are refused together: one exhaust of the hero cannot pay both", () => {
    const t = table(false, [TIRED_CARD_A, TIRED_CARD_B], PAGE);
    const command = playWith(t.card, [], {
      costReductionAbilities: [
        { instanceId: t.placed[0]!, abilityId: TIRED_A.ref.id },
        { instanceId: t.placed[1]!, abilityId: TIRED_B.ref.id },
      ],
    } as Partial<Command>);
    const applied = applyCommand(t.state, command, deps);
    expect(applied.ok).toBe(false);
  });

  it("a resource ability in the payment and a reduction that both exhaust one card are refused together", () => {
    const t = table(false, [DUAL], PAGE);
    const use: Payment = { ability: { instanceId: t.placed[0]!, abilityId: DUAL_RESOURCE.ref.id } };
    const reduce = { costReductionAbilities: [{ instanceId: t.placed[0]!, abilityId: DUAL_REDUCTION.ref.id }] };
    const applied = applyCommand(t.state, playWith(t.card, [use], reduce as Partial<Command>), deps);
    expect(applied.ok).toBe(false);
    if (!applied.ok) expect(applied.error.code).not.toBe("insufficient_resources");
  });

  it("a payment naming a card that is not there is refused as a payment, not by the reductions' dry run", () => {
    const t = table(false, [TIRED_CARD_A], PAGE);
    const stale: Payment = { ability: { instanceId: "no-such-card" as InstanceId, abilityId: SPARK_RESOURCE.ref.id } };
    const reduce = { costReductionAbilities: [{ instanceId: t.placed[0]!, abilityId: TIRED_A.ref.id }] };
    const applied = applyCommand(t.state, playWith(t.card, [stale], reduce as Partial<Command>), deps);
    expect(applied.ok).toBe(false);
    if (!applied.ok) expect(applied.error.code).not.toBe("internal_error");
  });

  it("a reduction and the card's own cost that both exhaust the hero are refused together", () => {
    const t = table(false, [TIRED_CARD_A], WEARY);
    const reduce = { costReductionAbilities: [{ instanceId: t.placed[0]!, abilityId: TIRED_A.ref.id }] };
    const applied = applyCommand(t.state, playWith(t.card, [], reduce as Partial<Command>), deps);
    expect(applied.ok).toBe(false);
    if (!applied.ok) expect(applied.error.code).not.toBe("insufficient_resources");
  });
});

describe("a basic power's additional cost that gives a status card (#1235)", () => {
  it("the stunned card goes through its window before the attack: replaced, the attack is not made", () => {
    for (const shielded of [true, false]) {
      const t = table(shielded, [BRUTE], SQUIRE);
      const villain = activeVillain(t.state).instanceId;
      const attack: Command = {
        type: "basicAttack",
        playerId: P1,
        attackerInstanceId: t.placed[0]!,
        targetInstanceId: villain,
      };
      const { events } = driveSession(startSession(t.state), deps, [attack]);
      const after = run(t.state, attack);
      expect(hero(after).statuses.stunned).toBe(shielded ? 0 : 1);
      if (t.shield) expect(mustInstance(after, t.shield).counters["shield"]).toBe(1);
      // RRG 1.8 "Cost" (p. 14): unpaid, "the effect associated with the costs does not occur". What was paid (the
      // ally's exhaust) stays paid; the ally takes no consequential damage from an attack it did not make.
      expect(mustInstance(after, villain).damage).toBe(shielded ? 0 : 2);
      expect(mustInstance(after, t.placed[0]!).exhausted).toBe(true);
      expect(mustInstance(after, t.placed[0]!).damage).toBe(shielded ? 0 : 1);
      const stopped = events.filter((e) => e.type === "unpaidCostStopped");
      expect(stopped).toEqual(
        shielded ? [{ type: "unpaidCostStopped", playerId: P1, instanceId: t.placed[0]!, stopped: "basicAttack" }] : [],
      );
    }
  });
});
