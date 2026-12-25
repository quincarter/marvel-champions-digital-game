import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CampaignChoiceAnswer, CampaignPendingChoice } from "@mc/engine";

const compose = vi.fn();
const load = vi.fn();
vi.mock("../../../session.js", () => ({
  campaignService: () => ({
    load,
    compose,
    definitionFor: () => ({ graph: { nodes: [{ id: "n1" }] } }),
  }),
}));
// Every card id in these tests is a priced Market card of the unit cost its id says.
vi.mock("./catalog.js", () => ({
  cardOf: (id: string) => ({ id, unitCost: Number(id.slice(0, 1)) }),
  numberField: () => 9,
  marketCatalog: () => ({ cards: [], prices: [] }),
  layoutOf: () => "wide",
}));
vi.mock("../../../i18n/translate.js", () => ({ t: (key: string) => key }));
vi.mock("../../../content/campaign-pool.js", () => ({ campaignCardsById: () => new Map() }));

import { MarketFlow } from "./flow.js";
import { newMarketState, type MarketState } from "./state.js";

const ask = (tier: number, seatNumber = 1): CampaignPendingChoice =>
  ({
    instructionId: "i",
    slot: `market-${tier}-1`,
    seatNumber,
    chooser: "eachSeat",
    random: false,
    options: [`${tier}0001`],
    citation: "c",
    text: "t",
  }) as unknown as CampaignPendingChoice;

/** A host that runs each load once, as the real one does for the latest request. */
function hostFlow(state: MarketState, left: string[], draw: () => void = () => undefined): MarketFlow {
  return new MarketFlow(state, draw, {
    load: async (_key, run) => {
      try {
        return { status: "ok", value: await run(new AbortController().signal) };
      } catch (error) {
        return { status: "error", error };
      }
    },
    leave: async (to) => {
      left.push(to);
      return true;
    },
    alive: () => true,
  });
}

function setup(): { state: MarketState; flow: MarketFlow; left: string[] } {
  const state = newMarketState({ runId: "r", answers: [] });
  state.record = { id: "r", seats: [{ seatNumber: 1, fields: {} }] } as never;
  state.pending = ask(1);
  state.cartSeatNumber = 1;
  state.cart = [
    { cardId: "10001", price: 1 },
    { cardId: "20001", price: 2 },
  ];
  state.status = "ready";
  const left: string[] = [];
  const flow = hostFlow(state, left);
  return { state, flow, left };
}

beforeEach(() => {
  compose.mockReset();
  load.mockReset();
});

describe("Market checkout", () => {
  it("is one transaction per ask: a failure on the second leaves the first done, the cart honest, and Done resumes without a double buy", async () => {
    const { state, flow } = setup();
    compose
      .mockResolvedValueOnce({ kind: "choice", choice: ask(2) })
      .mockRejectedValueOnce(new Error("storage"))
      .mockResolvedValueOnce({ kind: "done" });
    await flow.checkout();
    // The first ask is answered and kept; the second did not go through, so nothing of it is staged.
    expect(state.answers.map((a: CampaignChoiceAnswer) => a.slot)).toEqual(["market-1-1"]);
    expect(state.pending?.slot).toBe("market-2-1");
    expect(state.cart).toEqual([{ cardId: "20001", price: 2 }]);
    expect(state.notice).toBe("market.checkoutFailed");
    expect(state.busy).toBe(false);

    await flow.checkout();
    expect(state.answers.map((a: CampaignChoiceAnswer) => a.slot)).toEqual(["market-1-1", "market-2-1"]);
    expect(state.answers.flatMap((a: CampaignChoiceAnswer) => a.picked)).toEqual(["10001", "20001"]);
    expect(state.notice).toBeNull();
  });
});

describe("the stall keeper's cart word", () => {
  it("is set by a card that earns one, stands for one that does not, and is left behind with its card", () => {
    const { state, flow } = setup();
    state.cart = [];
    flow.toggleCart("10001", 1);
    expect(state.keeper.reaction).toEqual({ cart: ["10001"], line: { kind: "firstPick" } });
    flow.toggleCart("20001", 2);
    expect(state.keeper.reaction?.line).toEqual({ kind: "firstPick" });
    flow.toggleCart("60001", 6);
    expect(state.keeper.reaction).toEqual({ cart: ["10001", "20001", "60001"], line: { kind: "cleanedOut" } });
    flow.toggleCart("10001", 1);
    expect(state.cart.map((item) => item.cardId)).toEqual(["20001", "60001"]);
  });

  it("is marked as checking out for the whole of Done, between asks too", async () => {
    const { state, flow } = setup();
    const seen: boolean[] = [];
    compose.mockImplementation(async () => {
      seen.push(state.checkingOut);
      return seen.length === 1 ? { kind: "choice", choice: ask(2) } : { kind: "done" };
    });
    await flow.checkout();
    expect(seen).toEqual([true, true]);
    expect(state.checkingOut).toBe(false);
  });

  it("is over by the last draw of a Done that failed, so the shelf in use again has its own line", async () => {
    const { state } = setup();
    const drawn: boolean[] = [];
    const flow = hostFlow(state, [], () => void drawn.push(state.checkingOut));
    compose.mockRejectedValueOnce(new Error("storage"));
    await flow.checkout();
    expect(drawn.at(-1)).toBe(false);
  });
});

describe("Market carts", () => {
  it("never carries one seat's unconsumed cart into the next seat's turn", async () => {
    const { state, flow } = setup();
    // Seat 1 buys its 1U card; the next ask is seat 2's, and the 2U card still in seat 1's cart must not follow.
    compose.mockResolvedValueOnce({ kind: "choice", choice: ask(1, 2) });
    await flow.checkout();
    expect(state.pending?.seatNumber).toBe(2);
    expect(state.cartSeatNumber).toBe(2);
    expect(state.cart).toEqual([]);
  });

  it("keeps a committed composition when the hand-over to Briefing is refused, and Retry asks only the hand-over", async () => {
    const { state } = setup();
    const left: boolean[] = [];
    const answers = [true, false];
    const flow = new MarketFlow(state, () => undefined, {
      load: async (_key, run) => ({ status: "ok", value: await run(new AbortController().signal) }),
      // Refused the first time, accepted the second.
      leave: async () => {
        const accepted = answers.pop()!;
        left.push(accepted);
        return accepted;
      },
      alive: () => true,
    });
    const composed = { id: "r", attempt: { nodeId: "n2" }, seats: [{ seatNumber: 1, fields: {} }] };
    compose.mockResolvedValueOnce({ kind: "done", record: composed });
    await flow.checkout();
    // The compose wrote the composed record: it is adopted with the staged answer, not restored to the old ask.
    expect(state.record).toBe(composed);
    expect(state.composed).toBe(true);
    expect(state.answers.map((a: CampaignChoiceAnswer) => a.slot)).toEqual(["market-1-1"]);
    expect(state.status).toBe("error");
    await flow.retry();
    expect(compose, "retry never composes again from the stale record").toHaveBeenCalledTimes(1);
    expect(left).toEqual([false, true]);
  });
});

describe("Market load", () => {
  it("shows Retry when the first load fails, and retries from the load", async () => {
    const { state, flow } = setup();
    state.record = null;
    state.pending = null;
    load.mockRejectedValueOnce(new Error("storage"));
    await flow.load();
    expect(state.status).toBe("error");
    expect(state.busy).toBe(false);
    load.mockResolvedValueOnce(null);
    const left: string[] = [];
    const again = hostFlow(state, left);
    await again.retry();
    expect(left).toEqual(["saga"]);
  });
});
