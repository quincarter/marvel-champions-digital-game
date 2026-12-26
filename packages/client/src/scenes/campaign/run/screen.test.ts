// @vitest-environment happy-dom
/**
 * The Run screen of one visit: the load and its failures (missing run, read failure, a refused Aftermath hand-over), each press (Back once,
 * Open, Read, Briefing, Finale, Try again), the focus rules, and a load that finishes after the page went writes nothing.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  records: [] as ((record: unknown) => void)[],
  requests: [] as { key: string; data: unknown }[],
  accept: true,
  unfolded: { kind: "none" } as { kind: string },
  played: [] as string[],
  preview: async (): Promise<unknown> => null,
}));

vi.mock("../../../session.js", () => ({
  campaignService: () => ({
    load: () => new Promise((resolve) => h.records.push(resolve)),
    definitionFor: () => ({}),
    previewNextChoice: () => h.preview(),
  }),
  appSession: () => ({
    settings: { reducedMotion: false },
    music: { playInterlude: (id: string) => h.played.push(id) },
  }),
}));
vi.mock("../../../campaign/maps/index.js", () => ({
  campaignMapOf: (id: string) => (id === "gmw" ? { start: "start" } : undefined),
}));
vi.mock("../../../view/campaign-map-model.js", () => ({
  campaignMapModelOf: (
    _map: unknown,
    _run: unknown,
    _log: unknown,
    _definition: unknown,
    marketOpen: boolean | null,
  ) => ({
    marketOpen,
  }),
}));
vi.mock("../../../view/campaign-market-model.js", () => ({
  isMarketPendingChoice: (choice: unknown) => choice === "market",
}));
vi.mock("../../../campaign/story.js", () => ({ storyFor: () => ({}) }));
vi.mock("../../../content/campaign-pool.js", () => ({ campaignCardsById: () => new Map() }));
vi.mock("../../../view/campaign-run-model.js", () => ({ campaignRunModel: () => ({ issues: [] }) }));
vi.mock("../../../views/run/mc-run-page/mc-run-page.js", () => ({}));
vi.mock("./page-model.js", () => ({ runPageModelOf: (input: unknown) => input }));
vi.mock("../../../dom/pixelated-crop.js", () => ({
  pixelatedCrop: async () => null,
  pixelatedCropNow: () => undefined,
}));
vi.mock("../unfolded-game-route.js", () => ({ routeUnfoldedGame: async () => h.unfolded }));
vi.mock("../../../ui/transitions.js", () => ({
  requestScreenAsync: async (_scene: unknown, key: string, data: unknown) => {
    h.requests.push({ key, data });
    return h.accept;
  },
}));

const { RUN_EVENT } = await import("../../../components/run/run.types.js");
const { RouteVisit } = await import("../../../router/route-visit.js");
const { RoutedCampaignHost } = await import("../../../views/campaign/mc-campaign-route/campaign-route-host.js");
const { campaignFrameOf } = await import("../../../view/campaign-frame.js");
const { SCENES } = await import("../../keys.js");
const { startRunScreen } = await import("./screen.js");

afterEach(() => {
  h.records.length = 0;
  h.requests.length = 0;
  h.accept = true;
  h.unfolded = { kind: "none" };
  h.played.length = 0;
  h.preview = async () => null;
});

const flush = async (): Promise<void> => {
  for (let i = 0; i < 12; i++) await Promise.resolve();
};

interface Painted {
  status: { kind: string; message?: string; retry?: boolean } | null;
  model: unknown;
  campaignId: string;
  map: { model: { marketOpen: boolean | null }; selected: string | null } | null;
}

function open(stops: string[] = ["briefing"]) {
  const visit = new RouteVisit();
  const page = document.createElement("div") as unknown as HTMLElementTagNameMap["mc-run-page"];
  const redraw = vi.fn();
  const host = new RoutedCampaignHost<"mc-run-page">({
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
  const view = startRunScreen({
    scene: {} as never,
    data: { runId: "run-1" },
    host,
    screen: { stopOwn: () => undefined, isActive: () => false } as never,
    hints: { glyph: () => null } as never,
  });
  const painted = (): Painted => {
    view.paint(page, {} as never, campaignFrameOf({ width: 1440, height: 900 }));
    return page.model as unknown as Painted;
  };
  const press = (detail: object): void => void page.dispatchEvent(new CustomEvent(RUN_EVENT, { detail }));
  return { visit, host, view, page, painted, press, redraw };
}

describe("the Run screen", () => {
  it("shows Loading, then the run once it is read, and plays the campaign's interlude", async () => {
    const { painted, redraw } = open();
    expect(painted().status).toEqual({ kind: "loading" });
    h.records.shift()!({ campaignId: "trors" });
    await flush();
    expect(redraw).toHaveBeenCalled();
    expect(painted().status).toBeNull();
    expect(painted().campaignId).toBe("trors");
    expect(painted().model).toEqual({ issues: [] });
    expect(h.played).toEqual(["trors"]);
  });

  it("says a missing run plainly, with no Try again", async () => {
    const { painted } = open();
    h.records.shift()!(null);
    await flush();
    expect(painted().status).toMatchObject({ kind: "error", retry: false });
  });

  it("a refused Aftermath hand-over offers Try again, which asks the read again", async () => {
    h.unfolded = { kind: "refused" };
    const { painted, press } = open();
    h.records.shift()!({ campaignId: "trors" });
    await flush();
    expect(painted().status).toMatchObject({ kind: "error", retry: true });
    press({ type: "retry" });
    expect(painted().status).toEqual({ kind: "loading" });
    expect(h.records).toHaveLength(1);
  });

  it("a game routed to Aftermath draws nothing more", async () => {
    h.unfolded = { kind: "routed" };
    const { painted } = open();
    h.records.shift()!({ campaignId: "trors" });
    await flush();
    expect(painted().status).toEqual({ kind: "loading" });
    expect(h.played).toEqual([]);
  });

  it("Back leaves for the shelf before the run is read, once; a second press while leaving does nothing", async () => {
    const { press, host } = open();
    press({ type: "back" });
    press({ type: "back" });
    await flush();
    expect(h.requests).toEqual([{ key: SCENES.campaignSaga, data: {} }]);
    expect(host.signal.aborted).toBe(true);
  });

  it("Back leaves for the run's cover once it is read", async () => {
    const { press } = open();
    h.records.shift()!({ campaignId: "trors" });
    await flush();
    press({ type: "back" });
    await flush();
    expect(h.requests).toEqual([{ key: SCENES.campaignCover, data: { campaignId: "trors", runId: "run-1" } }]);
  });

  it("a refused Back gives the page back", async () => {
    h.accept = false;
    const { press, host } = open();
    press({ type: "back" });
    await flush();
    expect(host.leaving).toBe(false);
    press({ type: "back" });
    await flush();
    expect(h.requests).toHaveLength(2);
  });

  it("Open, Read, Briefing and Finale go where the page says", async () => {
    const { press } = open();
    press({ type: "open", nodeId: "n2" });
    await flush();
    expect(h.requests.at(-1)).toEqual({ key: SCENES.campaignIssue, data: { runId: "run-1", nodeId: "n2" } });
    const two = open();
    two.press({ type: "read", nodeId: "n1" });
    await flush();
    expect(h.requests.at(-1)).toEqual({
      key: SCENES.campaignOpener,
      data: {
        runId: "run-1",
        nodeId: "n1",
        returnTo: { key: SCENES.campaignRun, data: { runId: "run-1", place: "n1" } },
      },
    });
    const three = open();
    three.press({ type: "briefing" });
    await flush();
    expect(h.requests.at(-1)).toEqual({ key: SCENES.campaignBriefing, data: { runId: "run-1" } });
    const four = open();
    four.press({ type: "finale" });
    await flush();
    expect(h.requests.at(-1)).toEqual({ key: SCENES.campaignFinale, data: { runId: "run-1" } });
  });

  it("B leaves, and Start presses the bar's one button", async () => {
    const one = open(["briefing"]);
    expect(one.view.focus().primary?.()).toBe("briefing");
    expect(open(["finale"]).view.focus().primary?.()).toBe("finale");
    expect(open(["retry"]).view.focus().primary?.()).toBe("retry");
    expect(open(["status-back"]).view.focus().primary?.()).toBe("status-back");
    one.view.focus().onCancel?.();
    await flush();
    expect(h.requests.at(-1)?.key).toBe(SCENES.campaignSaga);
  });

  it("a read that finishes after the page went writes nothing", async () => {
    const { visit, painted, redraw } = open();
    visit.end();
    h.records.shift()!({ campaignId: "trors" });
    await flush();
    expect(redraw).not.toHaveBeenCalled();
    expect(painted().status).toEqual({ kind: "loading" });
    expect(h.played).toEqual([]);
  });

  describe("on a campaign's map", () => {
    const run = {
      history: [],
      shared: {},
      campaignId: "gmw",
      attempt: null,
      position: { nextNodeId: "nebula" },
      seats: [],
    };
    const openMap = async () => {
      const opened = open(["market", "briefing"]);
      h.records.shift()!(run);
      await flush();
      await flush();
      return opened;
    };

    it("opens the Market only when the runner's next question is the Market's", async () => {
      h.preview = async () => "market";
      expect((await openMap()).painted().map?.model.marketOpen).toBe(true);
      h.preview = async () => "another question";
      expect((await openMap()).painted().map?.model.marketOpen).toBe(false);
    });

    it("still draws the map when the question cannot be read", async () => {
      h.preview = async () => {
        throw new Error("no preview");
      };
      const { painted } = await openMap();
      expect(painted().status).toBeNull();
      expect(painted().map?.model.marketOpen).toBeNull();
    });

    it("never asks about an issue already composed: that visit is over", async () => {
      h.preview = async () => "market";
      const { painted } = open(["briefing"]);
      h.records.shift()!({ ...run, attempt: { nodeId: "nebula" } });
      await flush();
      await flush();
      expect(painted().map?.model.marketOpen).toBe(false);
    });

    it("scrolls a sideways map along it, whichever way the stick leans, and a list only down", () => {
      const { page, view } = open();
      const moved: unknown[] = [];
      const scroller = (over: object) => {
        page.scrollerFor = () =>
          ({ clientWidth: 768, clientHeight: 382, scrollBy: (by: unknown) => moved.push(by), ...over }) as never;
      };
      const { onScroll, onPage } = view.focus();
      // A classic scrollbar under a sideways map leaves 10px to scroll down.
      scroller({ scrollWidth: 820, scrollHeight: 392 });
      onScroll!(9, -0.3, 16);
      onPage!(1);
      scroller({ scrollWidth: 768, scrollHeight: 900 });
      onScroll!(9, -0.3, 16);
      expect(moved).toEqual([{ left: 9 }, { left: 400 }, { top: -0.3 }]);
    });

    it("selects a place, and goes to the Market's own page", async () => {
      const { painted, press } = await openMap();
      expect(painted().map?.selected).toBeNull();
      press({ type: "place", placeId: "nebula" });
      expect(painted().map?.selected).toBe("nebula");
      press({ type: "market" });
      expect(h.requests).toEqual([{ key: SCENES.campaignMarket, data: { runId: "run-1", answers: [] } }]);
    });
  });
});
