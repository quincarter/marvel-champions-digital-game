/**
 * The pay step's overpaying line through Make the Call (01071, issue #1827): the card paid for is the ally in the
 * discard pile, which the engine names (`PaymentQuery.overpayCard`). FFG ruling, RRG 1.0-1.4 era: "you CAN 'overpay'
 * for Hank Pym if using Make the Call". Real Ant-Man (12011, reads the total) and Wasp (13012, reads [energy]).
 */
import { CORE_CARDS } from "@mc/content";
import { cardOf, legalActions, type GameState, type InstanceId, type PlayerId } from "@mc/engine";
import { beforeAll, describe, expect, test } from "vitest";
import { POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import { EngineSessionCore } from "../engine/session-core.js";
import { beginPayment, paymentView, togglePayment } from "./payment-model.js";

const MAKE_THE_CALL = "01071";

let base: GameState;
let me: PlayerId;

beforeAll(async () => {
  const core = new EngineSessionCore();
  const started = await core.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "core-captain-marvel-leadership" }],
    seed: 11,
  });
  let state = { ...started.snapshot.state, cardPool: started.cardPool } as GameState;
  for (let guard = 0; guard < 40 && state.pendingChoice; guard++) {
    const choice = state.pendingChoice;
    const result = await core.dispatch({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.choiceId,
      selectedOptionIds: choice.options.slice(0, choice.minSelections).map((option) => option.optionId),
    });
    if (!result.ok) throw new Error("setup choice refused");
    state = { ...result.snapshot.state, cardPool: started.cardPool } as GameState;
  }
  base = state;
  me = state.players[0]!.playerId;
}, 120_000);

/** Make the Call in hand with the whole deck to pay from, and the ally `cardId` in the discard pile. */
function tableWith(cardId: string) {
  const seat = base.players[0]!;
  const all = [...seat.hand, ...seat.deck, ...seat.discard];
  const call = all.find((id) => cardOf(base, id)?.id === MAKE_THE_CALL)!;
  const ally = all.find((id) => id !== call && cardOf(base, id)?.type === "ally")!;
  const card = POOL_CARDS.find((c) => (c.id as string) === cardId) ?? CORE_CARDS.find((c) => c.id === cardId)!;
  const state: GameState = {
    ...base,
    cardPool: { ...base.cardPool, [cardId]: card },
    instances: { ...base.instances, [ally]: { ...base.instances[ally]!, cardId: card.id } },
    players: [{ ...seat, hand: all.filter((id) => id !== ally), deck: [], discard: [ally] }],
  };
  return { state, call, ally };
}

function payFor(state: GameState, call: InstanceId, ally: InstanceId) {
  const legal = legalActions(state, me, POOL_DEPS);
  if (legal.kind !== "turn") throw new Error(`expected a turn, got ${legal.kind}`);
  const entry = legal.legal.find((e) => e.action.kind === "playCard" && e.action.instanceId === call)!;
  expect(entry.targets).toEqual([ally]);
  const start = beginPayment(state, me, entry.action, ally, POOL_DEPS)!;
  /** Hand cards that generate exactly one resource of `type`. */
  const single = (type: "energy" | "mental" | "physical") =>
    start.query.sources.filter(
      (s) => s.kind === "handCard" && s.pool[type] === 1 && Object.values(s.pool).reduce((a, b) => a + b, 0) === 1,
    );
  const view = (ids: readonly { optionId: string }[]) =>
    paymentView(
      state,
      me,
      ids.reduce((p, s) => togglePayment(p, s.optionId), start),
      "x",
      POOL_DEPS,
    );
  return { start, single, view };
}

describe("overpaying through Make the Call", () => {
  test("Ant-Man: his sentence from the start, met by any resource past his cost", () => {
    const { state, call, ally } = tableWith("12011");
    const { start, single, view } = payFor(state, call, ally);
    expect(start.query.overpayCard).toBe(ally);
    expect(view([]).overpayHint).toMatchObject({ met: false });
    expect(view([]).overpayHint!.text).toContain("for each resource you overpaid for Ant-Man's cost");
    const cost = start.query.requirement.generic;
    const any = [...single("physical"), ...single("mental"), ...single("energy")];
    expect(any.length).toBeGreaterThan(cost);
    expect(view(any.slice(0, cost)).overpayHint!.met).toBe(false);
    expect(view(any.slice(0, cost + 1)).overpayHint!.text).toMatch(/^✓ Overpaid by 1: When Ant-Man enters play/);
  });

  test("Wasp: met only by an energy resource past her cost", () => {
    const { state, call, ally } = tableWith("13012");
    const { start, single, view } = payFor(state, call, ally);
    const cost = start.query.requirement.generic;
    const other = [...single("physical"), ...single("mental")];
    const energy = single("energy");
    expect(other.length).toBeGreaterThan(cost);
    expect(view(other.slice(0, cost + 1)).overpayHint).toMatchObject({ met: false });
    expect(view([...other.slice(0, cost), energy[0]!]).overpayHint!.text).toMatch(/^✓ Overpaid by 1 energy: /);
  });

  test("an ally that reads nothing overpaid says nothing", () => {
    const { state, call, ally } = tableWith("01084");
    expect(payFor(state, call, ally).view([]).overpayHint).toBeNull();
  });
});
