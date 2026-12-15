// @vitest-environment happy-dom
/**
 * The Deck edit screen of one visit: the read and its failures, the frozen-deck hand-over, the editing transaction's hand-over to the
 * builder (and a refused one), the write gate (Back and Try again do nothing while writing), and the focus rules.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  loads: [] as ((record: unknown) => void)[],
  begins: [] as (() => void)[],
  requests: [] as { key: string; data: unknown }[],
  accept: true,
  frozen: false,
}));

const RECORD = {
  id: "run-1",
  name: "My run",
  campaignId: "trors",
  poolVersion: "p1",
  createdAt: 1,
  updatedAt: 2,
  seats: [
    { seatNumber: 1, identityCardId: "hero", deck: { identityCardId: "hero", aspects: [], cards: [] }, grants: [] },
  ],
};

vi.mock("../../../platform/campaign-seat-mine.js", () => ({ campaignSeatsHeldHere: () => () => true }));
vi.mock("../../../session.js", () => ({
  campaignService: () => ({
    load: () => new Promise((resolve) => h.loads.push(resolve)),
    beginDeckEdit: (record: unknown) =>
      new Promise((resolve) => h.begins.push(() => resolve({ record, wrote: false }))),
    isDeckFreezeOptedIn: () => false,
    clearMigratedLegacyDeckFreezeOptIns: () => undefined,
  }),
}));
vi.mock("@mc/cards", () => ({ CAMPAIGNS: {} }));
vi.mock("@mc/content", () => ({ deckId: (id: string) => id }));
vi.mock("../../../campaign/pack-campaigns.js", () => ({ campaignRecordOf: () => ({}) }));
vi.mock("../../../content/campaign-pool.js", () => ({ campaignPool: () => [] }));
// The pool has no record of the test identity: its name falls back to its id.
vi.mock("../../../view/hero-names.js", () => ({ cardDisplayName: () => "Hero" }));
vi.mock("../../../view/campaign-deck-edit-model.js", () => ({
  campaignDeckContextOf: () => ({}),
  deckFreezePolicyOf: () => "none",
  frozenNonCampaignCardsOf: () => null,
}));
vi.mock("../shared/read-only-record.js", () => ({
  viewWithoutAttempt: (record: unknown) => record,
  frozenCardsOf: () => (h.frozen ? [] : null),
}));
vi.mock("../../../views/campaign-status/mc-campaign-status-page/mc-campaign-status-page.js", () => ({}));
vi.mock("../../../ui/transitions.js", () => ({
  requestScreenAsync: async (_scene: unknown, key: string, data: unknown) => {
    h.requests.push({ key, data });
    return h.accept;
  },
}));

const { CAMPAIGN_STATUS_EVENT } = await import("../../../components/campaign-status/campaign-status.types.js");
const { RouteVisit } = await import("../../../router/route-visit.js");
const { RoutedCampaignHost } = await import("../../../views/campaign/mc-campaign-route/campaign-route-host.js");
const { campaignFrameOf } = await import("../../../view/campaign-frame.js");
const { SCENES } = await import("../../keys.js");
const { startDeckEditScreen } = await import("./screen.js");

afterEach(() => {
  h.loads.length = 0;
  h.begins.length = 0;
  h.requests.length = 0;
  h.accept = true;
  h.frozen = false;
});

const flush = async (): Promise<void> => {
  for (let i = 0; i < 12; i++) await Promise.resolve();
};

const returnTo = { key: SCENES.campaignDossier, data: { runId: "run-1" } };

interface Painted {
  busy: boolean;
  retryLabel: string | null;
}

function open() {
  const visit = new RouteVisit();
  const page = document.createElement("div") as unknown as HTMLElementTagNameMap["mc-campaign-status-page"];
  const redraw = vi.fn();
  const host = new RoutedCampaignHost<"mc-campaign-status-page">({
    visit,
    sceneUp: () => true,
    element: page,
    leases: {} as never,
    frame: () => campaignFrameOf({ width: 1440, height: 900 }),
    ready: () => true,
    redraw,
    settled: async () => true,
    focus: { focus: () => undefined, focused: null },
    stops: () => new Map(),
  });
  const view = startDeckEditScreen({
    scene: {} as never,
    data: { runId: "run-1", seatNumber: 1, returnTo },
    host,
    screen: {} as never,
    hints: { glyph: () => null } as never,
  });
  const painted = (): Painted => {
    view.paint(page, {} as never, campaignFrameOf({ width: 1440, height: 900 }));
    return page.model as unknown as Painted;
  };
  const press = (type: "back" | "retry"): void =>
    void page.dispatchEvent(new CustomEvent(CAMPAIGN_STATUS_EVENT, { detail: { type } }));
  return { visit, host, view, painted, press, redraw };
}

describe("the Deck edit screen", () => {
  it("shows Loading while it reads, and a missing run plainly with Back only", async () => {
    const { painted } = open();
    expect(painted().busy).toBe(true);
    h.loads.shift()!(null);
    await flush();
    expect(painted()).toMatchObject({ busy: false, retryLabel: null });
  });

  it("hands over to the frozen-deck summary when the deck is frozen", async () => {
    h.frozen = true;
    open();
    h.loads.shift()!(RECORD);
    await flush();
    expect(h.requests).toEqual([
      { key: SCENES.campaignFrozenDeck, data: { runId: "run-1", seatNumber: 1, returnTo, title: "hero" } },
    ]);
  });

  it("a refused hand-over to the frozen deck offers Try again", async () => {
    h.frozen = true;
    h.accept = false;
    const { painted } = open();
    h.loads.shift()!(RECORD);
    await flush();
    expect(painted().retryLabel).not.toBeNull();
  });

  it("writes the run and opens the deck builder with the seat's deck and the campaign", async () => {
    open();
    h.loads.shift()!(RECORD);
    await flush();
    h.begins.shift()!();
    await flush();
    expect(h.requests).toHaveLength(1);
    expect(h.requests[0]!.key).toBe(SCENES.deckBuilder);
    expect(h.requests[0]!.data).toMatchObject({
      deck: { id: "campaign-run-1-seat-1", name: "My run — hero" },
      campaign: { runId: "run-1", seatNumber: 1, returnTo },
    });
  });

  it("a refused hand-over to the builder shows an error with Try again", async () => {
    h.accept = false;
    const { painted } = open();
    h.loads.shift()!(RECORD);
    await flush();
    h.begins.shift()!();
    await flush();
    expect(painted().retryLabel).not.toBeNull();
  });

  it("Back and Try again do nothing while the run is being written", async () => {
    const { press, view } = open();
    h.loads.shift()!(RECORD);
    await flush();
    press("back");
    press("retry");
    view.focus().onCancel?.();
    await flush();
    expect(h.requests).toEqual([]);
    expect(h.loads).toHaveLength(0);
  });

  it("Back leaves for where it came from once; a second press while leaving does nothing", async () => {
    const { press, host } = open();
    h.loads.shift()!(null);
    await flush();
    press("back");
    press("back");
    await flush();
    expect(h.requests).toEqual([returnTo]);
    expect(host.signal.aborted).toBe(true);
  });

  it("a refused Back gives the page back", async () => {
    h.accept = false;
    const { press, host } = open();
    h.loads.shift()!(null);
    await flush();
    press("back");
    await flush();
    expect(host.leaving).toBe(false);
    press("back");
    await flush();
    expect(h.requests).toHaveLength(2);
  });

  it("Try again reads the run once more", async () => {
    h.frozen = true;
    h.accept = false;
    const { press, painted } = open();
    h.loads.shift()!(RECORD);
    await flush();
    h.accept = true;
    press("retry");
    expect(painted().busy).toBe(true);
    expect(h.loads).toHaveLength(1);
  });

  it("B leaves, and A with nothing focused retries only when a retry is offered", async () => {
    const { view, painted } = open();
    expect(view.focus().primary?.()).toBe("back");
    h.loads.shift()!(null);
    await flush();
    expect(painted().retryLabel).toBeNull();
    expect(view.focus().primary?.()).toBe("back");
    view.focus().onCancel?.();
    await flush();
    expect(h.requests.at(-1)).toEqual(returnTo);
  });

  it("a read that finishes after the page went writes nothing", async () => {
    const { visit, redraw } = open();
    visit.end();
    h.loads.shift()!(RECORD);
    await flush();
    expect(redraw).not.toHaveBeenCalled();
    expect(h.begins).toHaveLength(0);
    expect(h.requests).toEqual([]);
  });
});
