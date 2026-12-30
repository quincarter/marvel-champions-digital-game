/**
 * The pay bar for a played event that also spends X (Lightning Strike 06006: printed cost 1, "Spend X [energy]
 * resources →"): X is part of the cost, so the bar asks for it and never calls it overpaid (issue #1818).
 */
import { wave1Scenario } from "@mc/cards";
import { applyCommand, createGame, type Command, type EngineDeps, type GameState, type InstanceId } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { actionAbilityCost } from "./cost-choice-model.js";
import { wastedPayHint } from "./guide-hints.js";
import { beginPayment, paymentShortBy, paymentView, togglePayment } from "./payment-model.js";

const STRIKE = "06006";
const CHASE = "06013"; // Chase Them Down: 1 [mental]
const ENERGY = "06022"; // 2 [energy]

/** The precon's hero past setup in hero form, holding exactly these cards. */
function holding(deck: string, ...codes: readonly string[]): { state: GameState; ids: readonly InstanceId[] } {
  const created = createGame(wave1Scenario("rhino", { players: [{ starterDeckId: deck }], seed: 11 }), POOL_DEPS);
  if (!created.ok) throw new Error(created.error.message);
  let state = created.state;
  const run = (command: Command): void => {
    const result = applyCommand(state, command, POOL_DEPS);
    if (!result.ok) throw new Error(result.error.message);
    state = result.state;
  };
  for (let guard = 0; state.pendingChoice && guard < 50; guard++) {
    const { playerId, choiceId, options, minSelections } = state.pendingChoice;
    const selectedOptionIds = options.slice(0, minSelections).map((option) => option.optionId);
    run({ type: "resolveChoice", playerId, choiceId, selectedOptionIds });
  }
  const seat = state.players[0]!;
  const all = [...seat.hand, ...seat.deck, ...seat.discard];
  const ids = codes.map((code) => all.find((id) => state.instances[id]?.cardId === code)!);
  state = {
    ...state,
    players: [
      {
        ...seat,
        identity: { ...seat.identity, form: "hero" },
        hand: ids,
        deck: all.filter((id) => !ids.includes(id)),
        discard: [],
      },
    ],
  };
  return { state, ids };
}

function paying(...codes: readonly string[]) {
  const { state, ids } = holding("thor-aggression", STRIKE, ...codes);
  const me = state.players[0]!.playerId;
  const open = beginPayment(state, me, { kind: "playCard", instanceId: ids[0]! }, null, POOL_DEPS)!;
  const view = (...picked: readonly InstanceId[]) => {
    const optionOf = (id: InstanceId) => open.query.sources.find((source) => source.instanceId === id)!.optionId;
    const payment = picked.reduce((so, id) => togglePayment(so, optionOf(id)), open);
    return paymentView(state, me, payment, "x", POOL_DEPS);
  };
  return { state, me, ids, view };
}

describe("the pay bar of an event that spends X", () => {
  test("asks for the printed cost and at least 1 more, and counts the energy as X, not overpaid", () => {
    const { ids, view } = paying(CHASE, ENERGY);
    const [, chase, energy] = ids as [InstanceId, InstanceId, InstanceId];
    // The printed cost is covered, X is not: the bar must not read as paid in full.
    const short = view(chase);
    expect(short).toMatchObject({ paid: 1, required: 2, requiredLabel: "2+", command: null, overpaid: 0 });
    expect(short.outstanding).toEqual([{ type: "energy", count: 1 }]);
    expect(paymentShortBy(short)).toBe(1);
    expect(view(energy, chase)).toMatchObject({ paid: 3, payReady: true, overpaid: 0, overpaidNote: null });
  });

  test("still asks for an energy when enough of another type is picked", () => {
    const { ids, view } = paying(CHASE, "06003"); // Defender of the Nine Realms
    const [, chase, other] = ids as [InstanceId, InstanceId, InstanceId];
    const twoOthers = view(chase, other);
    expect(twoOthers).toMatchObject({ paid: 2, command: null });
    expect(twoOthers.outstanding).toEqual([{ type: "energy", count: 1 }]);
    // Inspect says the same: two picked, and still 1 short.
    expect(paymentShortBy(twoOthers)).toBe(1);
  });

  test("what neither the printed cost nor X can take is still overpaid, and the warning names what was needed", () => {
    const { state, me, ids, view } = paying(CHASE, ENERGY, "06003"); // Defender of the Nine Realms
    const [, chase, energy, other] = ids as [InstanceId, InstanceId, InstanceId, InstanceId];
    const over = view(energy, chase, other);
    expect(paymentShortBy(over)).toBe(0);
    expect(over).toMatchObject({ paid: 4, payReady: true, overpaid: 1 });
    expect(wastedPayHint(state, POOL_DEPS, me, over)?.facts).toEqual({ paid: 4, required: 3, overpay: 1 });
  });
});

describe("the pay bar of a card in play that spends X (Energy Channel 01018)", () => {
  const CHANNEL = "01018";
  const ACTION = "01018.energy-channel-action" as never;

  /** Energy Channel in play, its Action being paid from exactly these cards in hand: Energy and Genius unless named. */
  function charging(deps: EngineDeps, ...codes: readonly string[]) {
    const inHand = codes.length > 0 ? codes : ["01088", "01089"];
    const { state, ids } = holding("core-captain-marvel-leadership", CHANNEL, ...inHand);
    const me = state.players[0]!.playerId;
    const [channel, first, second] = ids as [InstanceId, InstanceId, InstanceId];
    // An upgrade's Action is no part of the cost to play it.
    expect(actionAbilityCost(state, deps, me, { kind: "playCard", instanceId: channel })).toBeUndefined();
    const played = applyCommand(
      state,
      { type: "playCard", playerId: me, cardInstanceId: channel, payment: [], attachToInstanceId: null },
      deps,
    );
    if (!played.ok) throw new Error(played.error.message);
    const action = { kind: "useAbility", instanceId: channel, abilityId: ACTION } as const;
    const open = beginPayment(played.state, me, action, null, deps)!;
    const view = (...picked: readonly InstanceId[]) => {
      const optionOf = (id: InstanceId) => open.query.sources.find((source) => source.instanceId === id)!.optionId;
      const payment = picked.reduce((so, id) => togglePayment(so, optionOf(id)), open);
      return paymentView(played.state, me, payment, "x", deps);
    };
    return { state: played.state, me, view, first, second };
  }

  test("spending the least is the player's choice, never questioned for a card worth keeping", () => {
    // Lead from the Front (1 [energy], playable) spent as X while The Power of Leadership could be spent instead.
    const { state, me, view, first } = charging(POOL_DEPS, "01070", "01072");
    const least = view(first);
    expect(least).toMatchObject({ paid: 1, required: 1, choosesSpend: true, payReady: true, overpaid: 0 });
    expect(wastedPayHint(state, POOL_DEPS, me, least)).toBeNull();
    // The same picks for a fixed cost of 1 are questioned.
    expect(wastedPayHint(state, POOL_DEPS, me, { ...least, choosesSpend: false })?.key).toBe("wastedPay");
  });

  test("energy is X, anything else is overpaid", () => {
    const { view, first: energy, second: genius } = charging(POOL_DEPS);
    expect(view(energy)).toMatchObject({ paid: 2, requiredLabel: "1+", payReady: true, overpaid: 0 });
    expect(view(energy, genius)).toMatchObject({ paid: 4, payReady: true, overpaid: 2 });
  });

  test("'up to 2 resources of any type' takes 2 and overpays the rest", () => {
    const cost = { resourcesX: { resource: "any", bind: "x", min: 1, max: 2 } } as const;
    const {
      view,
      first: energy,
      second: genius,
    } = charging({
      ...POOL_DEPS,
      abilities: { ...POOL_DEPS.abilities, [ACTION]: { ...POOL_DEPS.abilities[ACTION]!, cost } },
    });
    expect(view(energy)).toMatchObject({ paid: 2, requiredLabel: "1–2", overpaid: 0 });
    expect(view(energy, genius)).toMatchObject({ paid: 4, payReady: true, overpaid: 2 });
  });
});
