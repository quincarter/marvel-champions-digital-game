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
import type { InstanceId } from "./ids.js";
import { overpaidBy, paymentFor, tryPayment } from "./legal.js";
import type { ValueSpec } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubEvent, stubResource, stubVillain } from "./testing/fixtures.js";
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

const COSTED = stubEvent({ id: "costed", cost: 1, abilities: [TOTAL.ref] });
const FREE = stubEvent({ id: "free", cost: 0, abilities: [TOTAL.ref] });
const TYPED = stubEvent({ id: "typed", cost: 1, abilities: [ENERGY_READ.ref] });
const NONE = stubEvent({ id: "none", cost: 1, abilities: [PAID.ref] });
const PHYSICAL = stubResource({ id: "physical-card", icons: 1, produces: { physical: 1 } });
const PHYSICAL_2 = stubResource({ id: "physical-card-2", icons: 1, produces: { physical: 1 } });
const ENERGY = stubResource({ id: "energy-card", icons: 1, produces: { energy: 1 } });
const WILD = stubResource({ id: "wild-card", icons: 1, produces: { wild: 1 } });
const VILLAIN = stubVillain({ id: "quiet", stages: [{ hp: flat(900), atk: 0, sch: 0 }] });
const CARDS = [COSTED, FREE, TYPED, NONE, PHYSICAL, PHYSICAL_2, ENERGY, WILD];
const deps = depsOf(TOTAL, ENERGY_READ, PAID);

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
