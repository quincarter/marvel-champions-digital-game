/**
 * What a payment overpays, for the pay step's hint (issue #1827): `PaymentQuery.overpayReads` names the `overpaid.*`
 * values the played card reads, and `overpaidBy` says what a selection overpays of each, as the card will read it.
 * RRG 1.8 "Cost" (p. 13): "Resources generated beyond the specified cost are considered to have been overpaid".
 * Synthetic cards only.
 */
import { flat } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition } from "./abilities.js";
import type { Command } from "./commands.js";
import { applyCommand } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { effectPlayOverpay, legalActions, overpaidBy, paymentFor, tryPayment } from "./legal.js";
import type { ValueSpec } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubAlly, stubEvent, stubResource, stubSupport, stubVillain } from "./testing/fixtures.js";
import { gameAtFirstTurn, P1 } from "./testing/wave3.js";

const reads = (id: string, ...names: readonly string[]) =>
  stubAbility(id, {
    trigger: { kind: "action" },
    effects: names.map((name) => ({
      kind: "dealDamage",
      target: { kind: "villain" },
      amount: { kind: "var", name } satisfies ValueSpec,
    })),
  } satisfies AbilityDefinition);

const TOTAL = reads("total.action", "overpaid.total");
const ENERGY_READ = reads("energy.action", "overpaid.energy");
/** Moon Girl's shape: reads what was paid, never what was overpaid. */
const PAID = reads("paid.action", "paid.total");

/** Make the Call's shape (01071): pay an ally's printed cost out of the discard pile, and put it into play. */
const CALL_ACTION = stubAbility("call.action", {
  trigger: { kind: "action" },
  cost: {
    payPrintedCostOf: {
      slot: "ally",
      from: { zone: "discard", player: "any", query: { categories: ["ally"] } },
      entersPlay: true,
    },
  },
  effects: [{ kind: "putIntoPlay", card: { kind: "slot", slot: "ally" }, controller: { kind: "controller" } }],
} satisfies AbilityDefinition);
const OVERPAID_ON_ENTRY = stubAbility("ally.enters", {
  trigger: { kind: "interrupt", forced: true, on: { on: "cardEntersPlay", selfIs: "target" } },
  effects: [{ kind: "dealDamage", target: { kind: "villain" }, amount: { kind: "var", name: "overpaid.total" } }],
} as unknown as AbilityDefinition);
const CALL = stubEvent({ id: "call", cost: 0, abilities: [CALL_ACTION.ref] });
const CALLED = stubAlly({ id: "called", cost: 1, atk: 1, thw: 1, hp: 2, abilities: [OVERPAID_ON_ENTRY.ref] });
const COSTED = stubEvent({ id: "costed", cost: 1, abilities: [TOTAL.ref] });
const FREE = stubEvent({ id: "free", cost: 0, abilities: [TOTAL.ref] });
const TYPED = stubEvent({ id: "typed", cost: 1, abilities: [ENERGY_READ.ref] });
const NONE = stubEvent({ id: "none", cost: 1, abilities: [PAID.ref] });
const PHYSICAL = stubResource({ id: "physical-card", icons: 1, produces: { physical: 1 } });
const PHYSICAL_2 = stubResource({ id: "physical-card-2", icons: 1, produces: { physical: 1 } });
const ENERGY = stubResource({ id: "energy-card", icons: 1, produces: { energy: 1 } });
const WILD = stubResource({ id: "wild-card", icons: 1, produces: { wild: 1 } });
const VILLAIN = stubVillain({ id: "quiet", stages: [{ hp: flat(900), atk: 0, sch: 0 }] });
const CALLED_FREE = stubAlly({
  id: "called-free",
  cost: 0,
  atk: 1,
  thw: 1,
  hp: 2,
  abilities: [OVERPAID_ON_ENTRY.ref],
});
/** Med Lab's shape (38028): an action that plays a card, its cost asked for as it does. */
const LAB_ACTION = stubAbility("lab.action", {
  trigger: { kind: "action" },
  effects: [{ kind: "playFromHand", player: { kind: "controller" }, filter: { name: "costed" } }],
} satisfies AbilityDefinition);
const LAB = stubSupport({ id: "lab", cost: 0, abilities: [LAB_ACTION.ref] });
const CARDS = [LAB, CALL, CALLED, CALLED_FREE, COSTED, FREE, TYPED, NONE, PHYSICAL, PHYSICAL_2, ENERGY, WILD];
const deps = depsOf(TOTAL, ENERGY_READ, PAID, CALL_ACTION, OVERPAID_ON_ENTRY, LAB_ACTION);

/** P1 at their first turn with exactly these cards in hand. */
function table(ids: readonly (typeof COSTED.id)[]): { state: GameState; hand: InstanceId[] } {
  const base = gameAtFirstTurn({ cards: CARDS, deps, villain: VILLAIN, deck: CARDS.flatMap((c) => [c.id, c.id]) });
  const player = base.players.find((p) => p.playerId === P1)!;
  const pool = [...player.hand, ...player.deck];
  const hand = ids.map(
    (id) =>
      pool.splice(
        pool.findIndex((i) => base.instances[i]!.cardId === id),
        1,
      )[0]!,
  );
  return {
    hand,
    state: { ...base, players: base.players.map((p) => (p.playerId === P1 ? { ...p, hand, deck: pool } : p)) },
  };
}

const query = (state: GameState, instanceId: InstanceId) =>
  paymentFor(state, P1, { kind: "playCard", instanceId }, {}, deps);

function overpaid(state: GameState, instanceId: InstanceId, spent: readonly InstanceId[]) {
  const attempt = tryPayment(
    state,
    P1,
    { kind: "playCard", instanceId },
    spent.map((id) => `hand:${id}`),
    {},
    deps,
  );
  if (!attempt.ok) return null;
  return overpaidBy(state, attempt.command as Extract<Command, { type: "playCard" }>, deps);
}

describe("PaymentQuery.overpayReads", () => {
  it("is set on a costed card and on a free one, and names the type a typed one reads", () => {
    const { state, hand } = table([COSTED.id, FREE.id, TYPED.id]);
    expect(query(state, hand[0]!)?.overpayReads).toEqual(["total"]);
    expect(query(state, hand[0]!)?.overpayMatters).toBeUndefined();
    expect(query(state, hand[1]!)).toMatchObject({ overpayReads: ["total"], overpayMatters: true });
    expect(query(state, hand[2]!)?.overpayReads).toEqual(["energy"]);
  });

  it("is absent for a card that reads only what was paid", () => {
    const { state, hand } = table([NONE.id, PHYSICAL.id]);
    expect(query(state, hand[0]!)).not.toBeNull();
    expect(query(state, hand[0]!)?.overpayReads).toBeUndefined();
  });
});

describe("a payment for another card's printed cost", () => {
  /** The ally in the discard pile, the action and two resources in hand. */
  function called() {
    const { state, hand } = table([CALL.id, CALLED.id, PHYSICAL.id, ENERGY.id]);
    const [call, ally, physical, energy] = hand as [InstanceId, InstanceId, InstanceId, InstanceId];
    const players = state.players.map((p) =>
      p.playerId === P1 ? { ...p, hand: [call, physical, energy], discard: [ally] } : p,
    );
    return { state: { ...state, players }, call, ally, physical, energy };
  }

  it("reads what that card reads, and counts what it will see", () => {
    const { state, call, ally, physical, energy } = called();
    expect(query(state, call)).toMatchObject({ overpayReads: ["total"], overpayCard: ally });
    const attempt = tryPayment(
      state,
      P1,
      { kind: "playCard", instanceId: call },
      [`hand:${physical}`, `hand:${energy}`],
      {},
      deps,
    );
    if (!attempt.ok) throw new Error(attempt.message);
    const command = attempt.command as Extract<Command, { type: "playCard" }>;
    // Either resource may be read as the one past the cost, as for a card played (below).
    expect(overpaidBy(state, command, deps, ally)).toMatchObject({ total: 1, physical: 1, energy: 1 });
  });
});

describe("a free card paid for by another", () => {
  it("still has a pay step, since overpaying means something for it", () => {
    const { state, hand } = table([CALL.id, CALLED_FREE.id, PHYSICAL.id]);
    const [call, ally, physical] = hand as [InstanceId, InstanceId, InstanceId];
    const players = state.players.map((p) =>
      p.playerId === P1 ? { ...p, hand: [call, physical], discard: [ally] } : p,
    );
    const now = { ...state, players };
    const legal = legalActions(now, P1, deps);
    if (legal.kind !== "turn") throw new Error(legal.kind);
    const entry = legal.legal.find((e) => e.action.kind === "playCard" && e.action.instanceId === call);
    expect(entry?.needsPayment).toBe(true);
    expect(query(now, call)).toMatchObject({ overpayReads: ["total"], overpayCard: ally, overpayMatters: true });
  });
});

describe("overpaidBy", () => {
  it("counts by type, a wild toward any, and leaves the state as it was", () => {
    const { state, hand } = table([TYPED.id, PHYSICAL.id, PHYSICAL_2.id, ENERGY.id, WILD.id]);
    const [typed, physical, physical2, energy, wild] = hand as [
      InstanceId,
      InstanceId,
      InstanceId,
      InstanceId,
      InstanceId,
    ];
    const before = JSON.stringify(state);
    expect(overpaid(state, typed, [physical])).toMatchObject({ total: 0, energy: 0 });
    expect(overpaid(state, typed, [physical, physical2])).toMatchObject({ total: 1, physical: 1, energy: 0 });
    expect(overpaid(state, typed, [physical, energy])).toMatchObject({ total: 1, energy: 1 });
    expect(overpaid(state, typed, [physical, wild])).toMatchObject({ total: 1, energy: 1 });
    expect(JSON.stringify(state)).toBe(before);
  });

  it("is null for a play the engine refuses", () => {
    const { state, hand } = table([COSTED.id]);
    const command = {
      type: "playCard",
      playerId: P1,
      cardInstanceId: hand[0]!,
      payment: [],
      attachToInstanceId: null,
    } as const;
    expect(overpaidBy(state, command, deps)).toBeNull();
  });
});

describe("a payment an effect asks for as it plays a card", () => {
  function asked() {
    const { state, hand } = table([LAB.id, COSTED.id, PHYSICAL.id, ENERGY.id]);
    const [lab, costed, physical, energy] = hand as [InstanceId, InstanceId, InstanceId, InstanceId];
    const run = (from: GameState, command: Command): GameState => {
      const result = applyCommand(from, command, deps);
      if (!result.ok) throw new Error(result.error.message);
      return result.state;
    };
    let next = run(state, {
      type: "playCard",
      playerId: P1,
      cardInstanceId: lab,
      payment: [],
      attachToInstanceId: null,
    });
    next = run(next, {
      type: "useAbility",
      playerId: P1,
      cardInstanceId: lab,
      abilityId: LAB_ACTION.ref.id,
      payment: [],
    });
    const choose = (optionIds: readonly string[]) =>
      run(next, {
        type: "resolveChoice",
        playerId: P1,
        choiceId: next.pendingChoice!.choiceId,
        selectedOptionIds: optionIds,
      });
    if (next.pendingChoice?.prompt.kind !== "spendResources") next = choose([costed]);
    expect(next.pendingChoice?.prompt.kind).toBe("spendResources");
    return { state: next, costed, paying: [`hand:${physical}`, `hand:${energy}`] as const };
  }

  it("reads that card, and counts what the picks would overpay without playing it", () => {
    const { state, costed, paying } = asked();
    const [physical] = paying;
    expect(effectPlayOverpay(state, [], deps)).toMatchObject({ cardId: costed, reads: ["total"] });
    expect(effectPlayOverpay(state, [physical], deps)?.overpaid.total).toBe(0);
    expect(effectPlayOverpay(state, paying, deps)?.overpaid.total).toBe(1);
    expect(state.pendingChoice?.prompt.kind).toBe("spendResources");
  });
});
