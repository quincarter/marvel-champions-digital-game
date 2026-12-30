/**
 * The pay bar for a played event that also spends X (Lightning Strike 06006: printed cost 1, "Spend X [energy]
 * resources →"): X is part of the cost, so the bar asks for it and never calls it overpaid (issue #1818).
 */
import { wave1Scenario } from "@mc/cards";
import { applyCommand, createGame, type Command, type GameState, type InstanceId } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { beginPayment, paymentView, togglePayment } from "./payment-model.js";

const STRIKE = "06006";
const CHASE = "06013"; // Chase Them Down: 1 [mental]
const ENERGY = "06022"; // 2 [energy]

/** Thor in hero form past setup, holding exactly these cards. */
function holding(...codes: readonly string[]): { state: GameState; ids: readonly InstanceId[] } {
  const created = createGame(
    wave1Scenario("rhino", { players: [{ starterDeckId: "thor-aggression" }], seed: 11 }),
    POOL_DEPS,
  );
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
  const { state, ids } = holding(STRIKE, ...codes);
  const me = state.players[0]!.playerId;
  const open = beginPayment(state, me, { kind: "playCard", instanceId: ids[0]! }, null, POOL_DEPS)!;
  const view = (...picked: readonly InstanceId[]) => {
    const optionOf = (id: InstanceId) => open.query.sources.find((source) => source.instanceId === id)!.optionId;
    const payment = picked.reduce((so, id) => togglePayment(so, optionOf(id)), open);
    return paymentView(state, me, payment, "x", POOL_DEPS);
  };
  return { ids, view };
}

describe("the pay bar of an event that spends X", () => {
  test("asks for the printed cost and at least 1 more, and counts the energy as X, not overpaid", () => {
    const { ids, view } = paying(CHASE, ENERGY);
    const [, chase, energy] = ids as [InstanceId, InstanceId, InstanceId];
    // The printed cost is covered, X is not: the bar must not read as paid in full.
    const short = view(chase);
    expect(short).toMatchObject({ paid: 1, requiredLabel: "2+", command: null, overpaid: 0 });
    expect(view(energy, chase)).toMatchObject({ paid: 3, payReady: true, overpaid: 0, overpaidNote: null });
  });

  test("what neither the printed cost nor X can take is still overpaid", () => {
    const { ids, view } = paying(CHASE, ENERGY, "06003"); // Defender of the Nine Realms
    const [, chase, energy, other] = ids as [InstanceId, InstanceId, InstanceId, InstanceId];
    expect(view(energy, chase, other)).toMatchObject({ paid: 4, payReady: true, overpaid: 1 });
  });
});
