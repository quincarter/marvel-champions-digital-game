// @vitest-environment happy-dom
/**
 * The Finale screen of one visit: the load and its failure, each press (Back once, Try again, the big button, Reread, the
 * lettered page), the focus rules, and a load that finishes after the page went writes nothing.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  records: [] as ((record: unknown) => void)[],
  requests: [] as { key: string; data: unknown }[],
  accept: true,
  paged: false,
  alreadyExpert: false,
  played: [] as string[],
  opens: false,
  winsUnlock: true,
  wonTrors: true,
  closed: false,
  wonExpert: false,
  runAsked: [] as unknown[],
  momentAsked: [] as unknown[][],
}));

vi.mock("../../../session.js", () => ({
  campaignService: () => ({
    load: () => new Promise((resolve) => h.records.push(resolve)),
    definitionFor: () => ({ graph: { nodes: [{ id: "n1" }, { id: "n9" }] } }),
  }),
  appSession: () => ({
    music: { playFinale: (id: string) => h.played.push(id) },
  }),
}));
vi.mock("../../../campaign/story.js", () => ({ storyFor: () => ({ finale: {} }) }));
vi.mock("../../../view/campaign-finale-model.js", () => ({
  finaleViewOf: () => ({ alreadyExpert: h.alreadyExpert }),
  finaleSpreadCropFor: () => (h.paged ? { file: "p" } : null),
}));
vi.mock("../../../view/unlock-splash-model.js", () => ({
  campaignOpensWaves: () => h.opens,
  winsUnlock: () => h.winsUnlock,
}));
vi.mock("../../../progression/progression.js", () => ({
  refreshUnlocks: async () => true,
  runProgress: async (run: unknown) => {
    h.runAsked.push(run);
    return { points: 60, earned: [], nearest: [], playedMs: 60_000 };
  },
  unlocks: () => ({
    campaignClosed: () => h.closed,
    progress: { wonCampaignIds: h.wonTrors ? ["trors"] : [], wonExpertCampaignIds: h.wonExpert ? ["trors"] : [] },
  }),
}));
vi.mock("../start-route.js", () => ({
  campaignStartTarget: (id: string, expert: boolean) => ({ key: "CampaignBriefing", data: { id, expert } }),
}));
vi.mock("../../../views/finale/mc-finale-page/mc-finale-page.js", () => ({}));
vi.mock("../moment-model.js", () => ({
  runMomentOf: (record: unknown, nodeId: string) => {
    h.momentAsked.push([record, nodeId]);
    return { kind: "moment-of", nodeId };
  },
}));
vi.mock("./page-model.js", () => ({ finalePageModelOf: (input: unknown) => input }));
vi.mock("../../../ui/transitions.js", () => ({
  requestScreenAsync: async (_scene: unknown, key: string, data: unknown) => {
    h.requests.push({ key, data });
    return h.accept;
  },
}));

const { FINALE_EVENT } = await import("../../../components/finale/finale.types.js");
const { RouteVisit } = await import("../../../router/route-visit.js");
const { RoutedCampaignHost } = await import("../../../views/campaign/mc-campaign-route/campaign-route-host.js");
const { campaignFrameOf } = await import("../../../view/campaign-frame.js");
const { SCENES } = await import("../../keys.js");
const { startFinaleScreen } = await import("./screen.js");

afterEach(() => {
  h.records.length = 0;
  h.requests.length = 0;
  h.played.length = 0;
  h.accept = true;
  h.paged = false;
  h.alreadyExpert = false;
  h.opens = false;
  h.winsUnlock = true;
  h.wonTrors = true;
  h.closed = false;
  h.wonExpert = false;
  h.runAsked.length = 0;
  h.momentAsked.length = 0;
});

const flush = async (): Promise<void> => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};

const RECORD = {
  id: "run-1",
  campaignId: "trors",
  history: [
    { gameId: "g1", outcome: "won", at: 100 },
    { gameId: null, outcome: "lost", at: 200 },
  ],
};

interface Painted {
  status: { kind: string; retry?: boolean } | null;
  record: unknown;
  runProgress: unknown;
  moment: unknown;
}

function open(stops: readonly string[] = ["primary"]) {
  const visit = new RouteVisit();
  const page = document.createElement("div") as unknown as HTMLElementTagNameMap["mc-finale-page"];
  const redraw = vi.fn();
  const host = new RoutedCampaignHost<"mc-finale-page">({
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
  const view = startFinaleScreen({
    scene: {} as never,
    data: { runId: "run-1" },
    host,
    screen: {} as never,
    hints: { glyph: () => null } as never,
  });
  const painted = (): Painted => {
    view.paint(page, {} as never, campaignFrameOf({ width: 1440, height: 900 }));
    return page.model as unknown as Painted;
  };
  const press = (detail: object): void => void page.dispatchEvent(new CustomEvent(FINALE_EVENT, { detail }));
  const loaded = async (): Promise<void> => {
    h.records.shift()!(RECORD);
    await flush();
  };
  return { visit, host, view, painted, press, redraw, loaded };
}

describe("the Finale screen", () => {
  it("shows Loading, then the finished run once it is read, and plays the finale track", async () => {
    const { painted, redraw, loaded } = open();
    expect(painted().status).toEqual({ kind: "loading" });
    await loaded();
    expect(redraw).toHaveBeenCalled();
    expect(painted().status).toBeNull();
    expect(painted().record).toBe(RECORD);
    expect(h.played).toEqual(["trors"]);
  });

  it("measures the run for its panel once the page is up: its games' time and what it added, in one read (#1525)", async () => {
    const { painted, loaded } = open();
    expect(painted()).toMatchObject({ runProgress: null });
    await loaded();
    await flush();
    expect(h.runAsked).toEqual([{ id: "run-1", gameIds: ["g1"], finishedAt: 200 }]);
    expect(painted().runProgress).toEqual({ points: 60, earned: [], nearest: [], playedMs: 60_000 });
  });

  it("asks for the last scenario's moment and hands it to the page, only once a run is up (#1682)", async () => {
    const one = open();
    expect(one.painted().moment).toBeNull();
    expect(h.momentAsked).toEqual([]);
    await one.loaded();
    expect(one.painted().moment).toEqual({ kind: "moment-of", nodeId: "n9" });
    expect(h.momentAsked).toEqual([[RECORD, "n9"]]);
    h.momentAsked.length = 0;
    const two = open();
    h.records.shift()!(Promise.reject(new Error("storage")));
    await flush();
    expect(two.painted().moment).toBeNull();
    expect(h.momentAsked).toEqual([]);
  });

  it("says a missing run plainly, and offers Try again after a failed read", async () => {
    const one = open();
    h.records.shift()!(null);
    await flush();
    expect(one.painted().status).toMatchObject({ kind: "error", retry: false });
    const two = open();
    h.records.shift()!(Promise.reject(new Error("storage")));
    await flush();
    expect(two.painted().status).toMatchObject({ kind: "error", retry: true });
    two.press({ type: "retry" });
    expect(two.painted().status).toEqual({ kind: "loading" });
    expect(h.records).toHaveLength(1);
  });

  it("Back leaves for the saga once; a second press while leaving does nothing", async () => {
    const { press, host } = open();
    press({ type: "back" });
    press({ type: "back" });
    await flush();
    expect(h.requests).toEqual([{ key: SCENES.campaignSaga, data: undefined }]);
    expect(host.signal.aborted).toBe(true);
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

  it("the big button starts the Expert campaign, or goes back to the saga when it is already Expert", async () => {
    const one = open();
    await one.loaded();
    one.press({ type: "primary" });
    await flush();
    expect(h.requests.at(-1)).toEqual({ key: "CampaignBriefing", data: { id: "trors", expert: true } });
    // Switched off under Free picks (#1833): no new run of it starts here.
    h.closed = true;
    const off = open();
    await off.loaded();
    off.press({ type: "primary" });
    await flush();
    expect(h.requests.at(-1)?.key).toBe(SCENES.campaignSaga);
    h.closed = false;
    h.alreadyExpert = true;
    const two = open();
    await two.loaded();
    two.press({ type: "primary" });
    await flush();
    expect(h.requests.at(-1)?.key).toBe(SCENES.campaignSaga);
  });

  it("the big button plays the unlock splash where the win opened something, and Expert campaign still starts it (#1524)", async () => {
    h.opens = true;
    const one = open();
    await one.loaded();
    one.press({ type: "primary" });
    await flush();
    expect(h.requests.at(-1)).toEqual({
      key: SCENES.campaignUnlocks,
      data: { campaignId: "trors", expertRun: false, expertAlreadyOpen: false },
    });
    const two = open();
    await two.loaded();
    two.press({ type: "expert" });
    await flush();
    expect(h.requests.at(-1)).toEqual({ key: "CampaignBriefing", data: { id: "trors", expert: true } });
    // A win that did not count for progress (an adjusted run) unlocked nothing: the big button keeps Expert campaign.
    h.wonTrors = false;
    const four = open();
    await four.loaded();
    four.press({ type: "primary" });
    await flush();
    expect(h.requests.at(-1)?.key).toBe("CampaignBriefing");
    h.wonTrors = true;
    // With everything open, or under Free picks, the win unlocked nothing: the big button keeps Expert campaign.
    h.winsUnlock = false;
    const three = open();
    await three.loaded();
    three.press({ type: "primary" });
    await flush();
    expect(h.requests.at(-1)?.key).toBe("CampaignBriefing");
  });

  it("presses before the run is read do nothing", async () => {
    const { press } = open();
    press({ type: "primary" });
    press({ type: "reread" });
    press({ type: "page" });
    await flush();
    expect(h.requests).toEqual([]);
  });

  it("Reread restarts at the Run, or rereads from issue one through the comic reader on a paged box", async () => {
    const one = open();
    await one.loaded();
    one.press({ type: "reread" });
    await flush();
    expect(h.requests.at(-1)).toEqual({ key: SCENES.campaignRun, data: { runId: "run-1" } });
    h.paged = true;
    const two = open();
    await two.loaded();
    two.press({ type: "reread" });
    await flush();
    expect(h.requests.at(-1)).toEqual({
      key: SCENES.campaignOpener,
      data: {
        runId: "run-1",
        nodeId: "n1",
        returnTo: { key: SCENES.campaignFinale, data: { runId: "run-1" } },
      },
    });
  });

  it("a lettered page opens the comic reader and returns here", async () => {
    const { press, loaded } = open();
    await loaded();
    press({ type: "page" });
    await flush();
    expect(h.requests.at(-1)).toEqual({
      key: SCENES.campaignOpener,
      data: { runId: "run-1", finale: true, returnTo: { key: SCENES.campaignFinale, data: { runId: "run-1" } } },
    });
  });

  it("B leaves for the saga, and Start takes the big button, Try again or Back by what is up", async () => {
    const one = open(["primary"]);
    const focus = one.view.focus();
    expect(focus.primary?.()).toBe("primary");
    focus.onCancel?.();
    await flush();
    expect(h.requests.at(-1)?.key).toBe(SCENES.campaignSaga);
    expect(open(["retry", "status-back"]).view.focus().primary?.()).toBe("retry");
    expect(open(["status-back"]).view.focus().primary?.()).toBe("status-back");
  });

  it("a read that finishes after the page went writes nothing", async () => {
    const { visit, painted, redraw } = open();
    visit.end();
    h.records.shift()!(RECORD);
    await flush();
    expect(redraw).not.toHaveBeenCalled();
    expect(painted().status).toEqual({ kind: "loading" });
    expect(h.played).toEqual([]);
  });

  it("an Expert run pays the splash's Expert bonus only where progress paid it (#1524)", async () => {
    h.opens = true;
    h.alreadyExpert = true;
    const adjusted = open();
    await adjusted.loaded();
    adjusted.press({ type: "primary" });
    await flush();
    expect(h.requests.at(-1)?.data).toMatchObject({ expertRun: false, expertAlreadyOpen: true });
    h.wonExpert = true;
    const counted = open();
    await counted.loaded();
    counted.press({ type: "primary" });
    await flush();
    expect(h.requests.at(-1)?.data).toMatchObject({ expertRun: true, expertAlreadyOpen: true });
  });
});
