// @vitest-environment happy-dom
/**
 * The Market screen of one visit: the load and its failure, each press (Back once, Retry, the cart, the receipt, Inspect), the
 * focus rules (B in its three steps, Start, the tiers, X, the receipt's single stop) and a load that finishes after the page went
 * writes nothing. The checkout's own transaction rules are in `flow.test.ts`.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  loads: [] as ((record: unknown) => void)[],
  composes: [] as { resolve: (result: unknown) => void; reject: (error: unknown) => void }[],
  requests: [] as { key: string; data: unknown }[],
  accept: true,
}));

vi.mock("../../../session.js", () => ({
  campaignService: () => ({
    load: () => new Promise((resolve) => h.loads.push(resolve)),
    compose: () => new Promise((resolve, reject) => h.composes.push({ resolve, reject })),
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
vi.mock("../../../views/market/mc-market-page/mc-market-page.js", () => ({}));
vi.mock("./page-model.js", () => ({
  afterIssueOf: () => ({ number: 1, previousNodeId: "n1" }),
  marketPageModelOf: (input: unknown) => input,
  viewOf: () => null,
}));
vi.mock("../../../ui/transitions.js", () => ({
  requestScreenAsync: async (_scene: unknown, key: string, data: unknown) => {
    h.requests.push({ key, data });
    return h.accept;
  },
}));

const { MARKET_EVENT } = await import("../../../components/market/market.types.js");
const { RouteVisit } = await import("../../../router/route-visit.js");
const { RoutedCampaignHost } = await import("../../../views/campaign/mc-campaign-route/campaign-route-host.js");
const { campaignFrameOf } = await import("../../../view/campaign-frame.js");
const { SCENES } = await import("../../keys.js");
const { startMarketScreen } = await import("./screen.js");

afterEach(() => {
  h.loads.length = 0;
  h.composes.length = 0;
  h.requests.length = 0;
  h.accept = true;
});

const flush = async (): Promise<void> => {
  for (let i = 0; i < 30; i++) await Promise.resolve();
};

const ask = (tier: number): unknown => ({
  instructionId: "i",
  slot: `market-${tier}-1`,
  seatNumber: 1,
  chooser: "eachSeat",
  random: false,
  options: [`${tier}0001`],
  citation: "c",
  text: "t",
});

interface Painted {
  state: {
    status: string;
    busy: boolean;
    receiptOpen: boolean;
    onlyAffordable: boolean;
    cart: { cardId: string }[];
    notice: string | null;
  };
}

function open() {
  const visit = new RouteVisit();
  const page = document.createElement("div") as unknown as HTMLElementTagNameMap["mc-market-page"];
  const element = page as unknown as Record<string, unknown>;
  const tiers: (1 | -1)[] = [];
  const jumps: number[] = [];
  element.stepTier = (direction: 1 | -1) => {
    tiers.push(direction);
    return `cart:${direction}`;
  };
  element.jumpTo = (price: number) => void jumps.push(price);
  element.scroller = null;
  element.scrollerFor = () => null;
  const redraw = vi.fn();
  const focused: (string | null)[] = [];
  let focusedNow: string | null = null;
  const host = new RoutedCampaignHost<"mc-market-page">({
    visit,
    sceneUp: () => true,
    element: page,
    leases: {} as never,
    frame: () => campaignFrameOf({ width: 1440, height: 900 }),
    ready: () => true,
    redraw,
    settled: async (fn) => {
      fn();
      return true;
    },
    focus: {
      focus: (key) => void focused.push(key),
      get focused() {
        return focusedNow;
      },
    },
    stops: () => new Map(),
  });
  const launched: { key: string; data: unknown }[] = [];
  const stopped: string[] = [];
  let inspectUp = false;
  const view = startMarketScreen({
    scene: {} as never,
    data: { runId: "r", answers: [] },
    host,
    screen: {
      launch: (key: string, data: unknown) => void launched.push({ key, data }),
      stopOwn: (key: string) => void stopped.push(key),
      isActive: (key: string) => key === SCENES.inspect && inspectUp,
    } as never,
    hints: { glyph: () => null } as never,
  });
  const painted = (): Painted => {
    view.paint(page, {} as never, campaignFrameOf({ width: 1440, height: 900 }));
    return page.model as unknown as Painted;
  };
  const press = (detail: object): void => void page.dispatchEvent(new CustomEvent(MARKET_EVENT, { detail }));
  /** Answers the load and the first compose, so the Market is stocked. */
  const stock = async (): Promise<void> => {
    h.loads.shift()!({ id: "r", seats: [{ seatNumber: 1, fields: {} }] });
    await flush();
    h.composes.shift()!.resolve({ kind: "choice", choice: ask(1) });
    await flush();
  };
  return {
    visit,
    host,
    view,
    page: element,
    painted,
    press,
    redraw,
    tiers,
    jumps,
    focused,
    launched,
    stopped,
    setInspect: (up: boolean) => void (inspectUp = up),
    setFocused: (key: string | null) => void (focusedNow = key),
    stock,
  };
}

describe("the Market screen", () => {
  it("loads the run, composes it, and shows the shelf", async () => {
    const { painted, stock, redraw } = open();
    expect(painted().state.status).toBe("loading");
    const before = redraw.mock.calls.length;
    await stock();
    expect(redraw.mock.calls.length).toBeGreaterThan(before);
    expect(painted().state.status).toBe("ready");
    expect(painted().state.busy).toBe(false);
  });

  it("a missing run goes to the shelf, and a failed read offers Retry", async () => {
    const one = open();
    h.loads.shift()!(null);
    await flush();
    expect(h.requests).toEqual([{ key: SCENES.campaignSaga, data: undefined }]);
    expect(one.host.signal.aborted).toBe(true);
    h.requests.length = 0;
    const two = open();
    h.loads.shift()!(Promise.reject(new Error("storage")));
    await flush();
    expect(two.painted().state.status).toBe("error");
    two.press({ type: "retry" });
    await flush();
    expect(h.loads).toHaveLength(1);
    expect(two.painted().state.status).toBe("loading");
  });

  it("Back leaves for the issue once; a second press while leaving does nothing", async () => {
    const { press, host, stock } = open();
    await stock();
    press({ type: "back" });
    press({ type: "back" });
    await flush();
    expect(h.requests).toEqual([{ key: SCENES.campaignIssue, data: { runId: "r", nodeId: "n1" } }]);
    expect(host.signal.aborted).toBe(true);
  });

  it("a refused Back gives the page back", async () => {
    const { press, host, stock } = open();
    await stock();
    h.accept = false;
    press({ type: "back" });
    await flush();
    expect(host.leaving).toBe(false);
    press({ type: "back" });
    await flush();
    expect(h.requests).toHaveLength(2);
  });

  it("a card press puts it in the cart, and again takes it out; the receipt opens and closes", async () => {
    const { press, painted, stock } = open();
    await stock();
    press({ type: "toggle", cardId: "10001", price: 1 });
    expect(painted().state.cart).toEqual([{ cardId: "10001", price: 1 }]);
    press({ type: "toggle", cardId: "10001", price: 1 });
    expect(painted().state.cart).toEqual([]);
    press({ type: "receipt", open: true });
    expect(painted().state.receiptOpen).toBe(true);
    // Behind the sheet no card can be added.
    press({ type: "toggle", cardId: "10001", price: 1 });
    expect(painted().state.cart).toEqual([]);
    press({ type: "receipt", open: false });
    expect(painted().state.receiptOpen).toBe(false);
  });

  it("the price chips jump to a tier, except behind the receipt; the filter toggles", async () => {
    const { press, painted, stock, jumps } = open();
    await stock();
    press({ type: "jump", price: 3 });
    expect(jumps).toEqual([3]);
    press({ type: "affordable" });
    expect(painted().state.onlyAffordable).toBe(true);
    press({ type: "receipt", open: true });
    press({ type: "jump", price: 4 });
    press({ type: "affordable" });
    expect(jumps).toEqual([3]);
    expect(painted().state.onlyAffordable).toBe(true);
  });

  it("Inspect launches the sheet with the note, and the visit ending stops it", async () => {
    const { press, launched, stopped, visit, stock } = open();
    await stock();
    press({ type: "inspect", cardId: "10001", note: "Need 2 more" });
    press({ type: "inspect", cardId: "20001", note: "" });
    expect(launched).toEqual([
      { key: SCENES.inspect, data: { card: { cardId: "10001", face: { kind: "front" } }, note: "Need 2 more" } },
      { key: SCENES.inspect, data: { card: { cardId: "20001", face: { kind: "front" } } } },
    ]);
    visit.end();
    expect(stopped).toEqual([SCENES.inspect]);
  });

  it("B closes the receipt, then takes the cart back, then leaves", async () => {
    const { press, view, painted, stock } = open();
    await stock();
    press({ type: "toggle", cardId: "10001", price: 1 });
    press({ type: "receipt", open: true });
    const focus = view.focus();
    focus.onCancel?.();
    expect(painted().state.receiptOpen).toBe(false);
    expect(painted().state.cart).toHaveLength(1);
    focus.onCancel?.();
    expect(painted().state.cart).toEqual([]);
    expect(h.requests).toEqual([]);
    focus.onCancel?.();
    await flush();
    expect(h.requests.at(-1)?.key).toBe(SCENES.campaignIssue);
  });

  it("Start closes the receipt when it is open, and finishes shopping otherwise", async () => {
    const { press, view, painted, stock } = open();
    await stock();
    press({ type: "receipt", open: true });
    view.focus().onPause?.();
    expect(painted().state.receiptOpen).toBe(false);
    view.focus().onPause?.();
    await flush();
    // The checkout composes with the answer: it is under way.
    expect(h.composes).toHaveLength(1);
    expect(painted().state.busy).toBe(true);
  });

  it("LB / RB step the tiers and move focus to the tier's first card; not behind the receipt", async () => {
    const { press, view, tiers, focused, stock } = open();
    await stock();
    view.focus().onTab?.(1);
    view.focus().onTab?.(-1);
    expect(tiers).toEqual([1, -1]);
    expect(focused).toEqual(["cart:1", "cart:-1"]);
    press({ type: "receipt", open: true });
    view.focus().onTab?.(1);
    expect(tiers).toHaveLength(2);
  });

  it("X toggles the affordable filter", async () => {
    const { view, painted, stock } = open();
    await stock();
    view.focus().onToggle?.();
    expect(painted().state.onlyAffordable).toBe(true);
    view.focus().onToggle?.();
    expect(painted().state.onlyAffordable).toBe(false);
  });

  it("behind the receipt only its Close is a stop and hover is blocked", async () => {
    const { press, view, stock } = open();
    await stock();
    const keys = ["back", "done", "receipt-close", "cart:10001"];
    expect(view.arrange?.(keys)).toEqual(keys);
    expect(view.hoverBlocked?.()).toBe(false);
    press({ type: "receipt", open: true });
    expect(view.arrange?.(keys)).toEqual(["receipt-close"]);
    expect(view.hoverBlocked?.()).toBe(true);
  });

  it("an open Inspect blocks the focus route; the focused stop rides on the page", async () => {
    const { view, page, setInspect, stock } = open();
    await stock();
    const focus = view.focus();
    expect(focus.blocked?.()).toBe(false);
    setInspect(true);
    expect(focus.blocked?.()).toBe(true);
    focus.onFocusChange?.("cart:10001");
    expect(page.focusedStop).toBe("cart:10001");
    focus.onFocusChange?.(null);
    expect(page.focusedStop).toBe("");
  });

  it("a read that finishes after the page went writes nothing", async () => {
    const { visit, painted, redraw } = open();
    // Starting the screen drew Loading once; nothing after the page went.
    const before = redraw.mock.calls.length;
    visit.end();
    h.loads.shift()!({ id: "r", seats: [] });
    await flush();
    expect(redraw.mock.calls.length).toBe(before);
    expect(h.composes).toHaveLength(0);
    expect(painted().state.status).toBe("loading");
  });
});
