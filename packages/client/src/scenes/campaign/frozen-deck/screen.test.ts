// @vitest-environment happy-dom
/**
 * The Frozen deck screen of one visit: the load and its failures, the hand-over back to Deck edit for a deck that is not
 * frozen, each press (Back / Done once, Market, Try again), the focus rules, and a load that finishes after the page went
 * writes nothing.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  records: [] as ((record: unknown) => void)[],
  requests: [] as { key: string; data: unknown }[],
  accept: true,
  /** What `frozenCardsOf` answers: the frozen cards, or null for a deck that is not frozen. */
  frozen: [] as unknown[] | null,
}));

const seat = { seatNumber: 1, deck: {}, grants: [], fields: {} };

vi.mock("../../../session.js", () => ({
  campaignService: () => ({
    load: () => new Promise((resolve) => h.records.push(resolve)),
    previewNextChoice: async () => null,
  }),
}));
vi.mock("@mc/cards", () => ({
  CAMPAIGNS: { trors: { graph: { kind: "linear", nodes: [{ id: "n1" }] } } },
}));
vi.mock("../../../campaign/campaign-service.js", () => ({ CAMPAIGN_RECORDS: { trors: {} } }));
vi.mock("../../../content/campaign-pool.js", () => ({
  campaignCardsById: () => new Map(),
  campaignPool: () => [],
}));
vi.mock("../shared/read-only-record.js", () => ({
  viewWithoutAttempt: (record: unknown) => record,
  frozenCardsOf: () => h.frozen,
}));
vi.mock("../../../view/campaign-deck-edit-model.js", () => ({
  campaignDeckContextOf: () => ({}),
  campaignDeckEditModel: () => ({}),
}));
vi.mock("../../../view/campaign-frozen-deck-model.js", () => ({
  frozenDeckModelOf: () => ({ rows: [], hasMarket: true }),
}));
vi.mock("../../../views/frozen-deck/mc-frozen-deck-page/mc-frozen-deck-page.js", () => ({}));
vi.mock("./page-model.js", () => ({ frozenDeckPageModelOf: (input: unknown) => input }));
vi.mock("../../../ui/transitions.js", () => ({
  requestScreenAsync: async (_scene: unknown, key: string, data: unknown) => {
    h.requests.push({ key, data });
    return h.accept;
  },
}));

const { FROZEN_DECK_EVENT } = await import("../../../components/frozen-deck/frozen-deck.types.js");
const { RouteVisit } = await import("../../../router/route-visit.js");
const { RoutedCampaignHost } = await import("../../../views/campaign/mc-campaign-route/campaign-route-host.js");
const { campaignFrameOf } = await import("../../../view/campaign-frame.js");
const { SCENES } = await import("../../keys.js");
const { startFrozenDeckScreen } = await import("./screen.js");

afterEach(() => {
  h.records.length = 0;
  h.requests.length = 0;
  h.accept = true;
  h.frozen = [];
});

const flush = async (): Promise<void> => {
  for (let i = 0; i < 12; i++) await Promise.resolve();
};

interface Painted {
  status: { kind: string; message?: string; retry?: boolean } | null;
  model: unknown;
  heroName: string | null;
}

const returnTo = { key: SCENES.campaignDossier, data: { runId: "run-1" } };

function open(stops: readonly string[] = ["done"]) {
  const visit = new RouteVisit();
  const page = document.createElement("div") as unknown as HTMLElementTagNameMap["mc-frozen-deck-page"];
  const redraw = vi.fn();
  const host = new RoutedCampaignHost<"mc-frozen-deck-page">({
    visit,
    sceneUp: () => true,
    element: page,
    leases: {} as never,
    frame: () => campaignFrameOf({ width: 1440, height: 900 }),
    ready: () => true,
    redraw,
    settled: async () => true,
    focus: { focus: () => undefined, focused: null },
    stops: () =>
      new Map(stops.map((key) => [key, { rect: { x: 0, y: 0, width: 1, height: 1 }, activate: () => undefined }])),
  });
  const view = startFrozenDeckScreen({
    scene: {} as never,
    data: { runId: "run-1", seatNumber: 1, returnTo, title: "Groot" },
    host,
    screen: {} as never,
    hints: { glyph: () => null } as never,
  });
  const painted = (): Painted => {
    view.paint(page, {} as never, campaignFrameOf({ width: 1440, height: 900 }));
    return page.model as unknown as Painted;
  };
  const press = (detail: object): void => void page.dispatchEvent(new CustomEvent(FROZEN_DECK_EVENT, { detail }));
  const record = { campaignId: "trors", seats: [seat], position: { nextNodeId: null }, attempt: null };
  return { visit, host, view, painted, press, redraw, record };
}

describe("the Frozen deck screen", () => {
  it("shows Loading, then the summary once the run is read", async () => {
    const { painted, redraw, record } = open();
    expect(painted().status).toEqual({ kind: "loading" });
    expect(painted().heroName).toBe("Groot");
    h.records.shift()!(record);
    await flush();
    expect(redraw).toHaveBeenCalled();
    expect(painted().status).toBeNull();
    expect(painted().model).toMatchObject({ hasMarket: true });
  });

  it("says a missing run or seat plainly, with no Try again", async () => {
    const one = open();
    h.records.shift()!(null);
    await flush();
    expect(one.painted().status).toMatchObject({ kind: "error", retry: false });
    const two = open();
    h.records.shift()!({ ...two.record, seats: [] });
    await flush();
    expect(two.painted().status).toMatchObject({ kind: "error", retry: false });
    const three = open();
    h.records.shift()!({ ...three.record, campaignId: "nope" });
    await flush();
    expect(three.painted().status).toMatchObject({ kind: "error", retry: false });
  });

  it("offers Try again after a failed read, and Try again reads once more", async () => {
    const { painted, press } = open();
    h.records.shift()!(Promise.reject(new Error("storage")));
    // A rejecting load: the mocked service resolves with the rejected promise, which the load sees as a failure.
    await flush();
    expect(painted().status).toMatchObject({ kind: "error", retry: true });
    press({ type: "retry" });
    expect(painted().status).toEqual({ kind: "loading" });
    expect(h.records).toHaveLength(1);
  });

  it("hands a deck that is not frozen straight back to Deck edit, and shows Try again when that is refused", async () => {
    h.frozen = null;
    const one = open();
    h.records.shift()!(one.record);
    await flush();
    expect(h.requests).toEqual([{ key: SCENES.campaignDeckEdit, data: { runId: "run-1", seatNumber: 1, returnTo } }]);
    h.requests.length = 0;
    h.accept = false;
    const two = open();
    h.records.shift()!(two.record);
    await flush();
    expect(h.requests).toHaveLength(1);
    expect(two.host.leaving).toBe(false);
    expect(two.painted().status).toMatchObject({ kind: "error", retry: true });
  });

  it("Back and Done leave for where the deck was opened from, once; a second press while leaving does nothing", async () => {
    const { press, host } = open();
    press({ type: "back" });
    press({ type: "done" });
    await flush();
    expect(h.requests).toEqual([{ key: returnTo.key, data: returnTo.data }]);
    expect(host.signal.aborted).toBe(true);
  });

  it("a refused Back gives the page back", async () => {
    h.accept = false;
    const { press, host } = open();
    press({ type: "done" });
    await flush();
    expect(host.leaving).toBe(false);
    press({ type: "back" });
    await flush();
    expect(h.requests).toHaveLength(2);
  });

  it("the Market goes to the Briefing", async () => {
    const { press } = open();
    press({ type: "market" });
    await flush();
    expect(h.requests).toEqual([{ key: SCENES.campaignBriefing, data: { runId: "run-1" } }]);
  });

  it("B leaves, and Start answers Done, then Try again, then Back", async () => {
    const one = open(["done"]);
    expect(one.view.focus().primary?.()).toBe("done");
    one.view.focus().onCancel?.();
    await flush();
    expect(h.requests.at(-1)).toEqual({ key: returnTo.key, data: returnTo.data });
    expect(open(["retry"]).view.focus().primary?.()).toBe("retry");
    expect(open(["status-back"]).view.focus().primary?.()).toBe("status-back");
  });

  it("a read that finishes after the page went writes nothing", async () => {
    const { visit, painted, redraw, record } = open();
    visit.end();
    h.records.shift()!(record);
    await flush();
    expect(redraw).not.toHaveBeenCalled();
    expect(painted().status).toEqual({ kind: "loading" });
    expect(h.requests).toHaveLength(0);
  });
});
