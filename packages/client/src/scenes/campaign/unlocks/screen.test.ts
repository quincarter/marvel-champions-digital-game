// @vitest-environment happy-dom
/**
 * The unlock splash screen of one visit: it computes the splash and marks it seen as it plays, runs the reveal's clock (and skips it),
 * opens on the end state when motion is reduced, takes Continue and Back, sets its focus rules, and goes straight to the Saga when
 * the win opened nothing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  requests: [] as { key: string; data: unknown }[],
  accept: true,
  reduced: false,
  splash: null as unknown,
  news: true,
  summaries: [] as unknown[],
  listFails: false,
  savesFail: false,
  remembered: [] as string[],
  inputs: [] as unknown[],
}));

vi.mock("../../../session.js", () => ({
  appSession: () => ({
    settings: { reducedMotion: h.reduced },
    store: {
      listSaves: async () => {
        if (h.savesFail) throw new Error("no saves");
        return [];
      },
    },
  }),
  campaignService: () => ({
    storage: {
      list: async () => {
        if (h.listFails) throw new Error("no store");
        return h.summaries;
      },
    },
  }),
}));
vi.mock("../saga/unlock-splash.js", () => ({ wonAtOf: () => () => 0 }));
vi.mock("../../../progression/progression.js", () => ({ refreshUnlocks: async () => true, unlocks: () => ({}) }));
vi.mock("../../../platform/unlock-splash-seen.js", () => ({
  splashIsNews: () => h.news,
  rememberUnlockSplashSeen: (id: string) => h.remembered.push(id),
}));
vi.mock("../../../view/unlock-splash-model.js", () => ({
  unlockSplashOf: (input: unknown) => {
    h.inputs.push(input);
    return h.splash;
  },
}));
vi.mock("../start-route.js", () => ({
  campaignStartTarget: (id: string, expert: boolean) => ({ key: "CampaignRoster", data: { id, expert } }),
}));
vi.mock("../../../views/unlock-splash/mc-unlock-splash-page/mc-unlock-splash-page.js", () => ({}));
vi.mock("./page-model.js", () => ({ unlocksPageModelOf: (input: unknown) => input }));
vi.mock("../../../ui/transitions.js", () => ({
  requestScreenAsync: async (_scene: unknown, key: string, data: unknown) => {
    h.requests.push({ key, data });
    return h.accept;
  },
}));

const { UNLOCK_SPLASH_EVENT, UNLOCK_STAGE } = await import("../../../components/unlock-splash/unlock-splash.types.js");
const { RouteVisit } = await import("../../../router/route-visit.js");
const { RoutedCampaignHost } = await import("../../../views/campaign/mc-campaign-route/campaign-route-host.js");
const { campaignFrameOf } = await import("../../../view/campaign-frame.js");
const { SCENES } = await import("../../keys.js");
const { startUnlocksScreen } = await import("./screen.js");

const SPLASH = {
  finishedCampaignId: "next_evol",
  boxes: [{ campaignId: "aoa", name: "Age of Apocalypse", volume: 8 }],
  heroes: [{}, {}],
  scenarios: [{}],
  expertOpened: true,
  points: 500,
};

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  h.requests.length = 0;
  h.remembered.length = 0;
  h.inputs.length = 0;
  h.accept = true;
  h.reduced = false;
  h.splash = SPLASH;
  h.news = true;
  h.summaries = [];
  h.listFails = false;
  h.savesFail = false;
});

const flush = async (): Promise<void> => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};

async function open(stops: readonly string[] = ["skip"]) {
  const visit = new RouteVisit();
  const page = document.createElement("div") as unknown as HTMLElementTagNameMap["mc-unlock-splash-page"];
  const redraw = vi.fn();
  const focused = { key: null as string | null };
  const host = new RoutedCampaignHost<"mc-unlock-splash-page">({
    visit,
    sceneUp: () => true,
    element: page,
    leases: {} as never,
    frame: () => campaignFrameOf({ width: 1440, height: 900 }),
    ready: () => true,
    redraw,
    settled: async () => true,
    focus: {
      focus: (key) => (focused.key = key),
      get focused() {
        return focused.key;
      },
    },
    stops: () =>
      new Map(stops.map((key) => [key, { rect: { x: 0, y: 0, width: 1, height: 1 }, activate: () => undefined }])),
  });
  const view = startUnlocksScreen({
    scene: {} as never,
    data: { campaignId: "next_evol", expertRun: true, expertAlreadyOpen: false },
    host,
    screen: {} as never,
    hints: { glyph: () => null } as never,
  });
  await flush();
  const painted = (): { stage: number; reduced: boolean } => {
    view.paint(page, {} as never, campaignFrameOf({ width: 1440, height: 900 }));
    return page.model as unknown as { stage: number; reduced: boolean };
  };
  const press = (type: string): void =>
    void page.dispatchEvent(new CustomEvent(UNLOCK_SPLASH_EVENT, { detail: { type } }));
  return { visit, host, view, painted, press, redraw };
}

h.splash = SPLASH;

describe("the unlock splash screen", () => {
  it("builds the splash from the route's data, marks it seen as it plays, and starts on the sealed box", async () => {
    const { painted, view } = await open();
    expect(h.inputs).toEqual([
      expect.objectContaining({
        finishedCampaignId: "next_evol",
        expertRun: true,
        expertAlreadyOpen: false,
        firstShowing: true,
      }),
    ]);
    expect(h.remembered).toEqual(["next_evol"]);
    expect(view.ready?.()).toBe(true);
    expect(painted()).toMatchObject({ stage: UNLOCK_STAGE.sealed, reduced: false });
  });

  it("a splash that is not news (seen, or won before its record) pays no points and stamps no Expert again", async () => {
    h.news = false;
    await open();
    expect(h.inputs[0]).toMatchObject({ firstShowing: false, expertAlreadyOpen: true });
  });

  it("advances through the stages on its clock, ending on the buttons", async () => {
    const { painted, redraw } = await open();
    const stages: number[] = [];
    for (let i = 0; i < 12; i++) {
      await vi.advanceTimersByTimeAsync(1000);
      stages.push(painted().stage);
    }
    expect(stages[0]).toBe(UNLOCK_STAGE.sealed);
    expect(stages[1]).toBeGreaterThanOrEqual(UNLOCK_STAGE.cracked);
    expect(stages.at(-1)).toBe(UNLOCK_STAGE.done);
    expect([...stages].sort((a, b) => a - b)).toEqual(stages);
    expect(redraw).toHaveBeenCalled();
  });

  it("skips to the end on a skip press, once, and the clock draws nothing more", async () => {
    const { painted, press, redraw } = await open();
    press("skip");
    expect(painted().stage).toBe(UNLOCK_STAGE.done);
    const draws = redraw.mock.calls.length;
    await vi.advanceTimersByTimeAsync(20_000);
    expect(redraw.mock.calls.length).toBe(draws);
  });

  it("opens straight on the end state when motion is reduced", async () => {
    h.reduced = true;
    const { painted } = await open();
    expect(painted()).toMatchObject({ stage: UNLOCK_STAGE.done, reduced: true });
  });

  it("Continue signs the next box's first run, Back goes to the saga, and a refused hand-over gives the page back", async () => {
    const one = await open();
    one.press("continue");
    await flush();
    expect(h.requests.at(-1)).toEqual({ key: "CampaignRoster", data: { id: "aoa", expert: false } });
    const two = await open();
    two.press("back");
    await flush();
    expect(h.requests.at(-1)).toEqual({ key: SCENES.campaignSaga, data: {} });
    h.accept = false;
    const three = await open();
    three.press("back");
    await flush();
    expect(three.host.leaving).toBe(false);
  });

  it("goes straight to the saga when the win opened nothing", async () => {
    h.splash = null;
    const { view } = await open();
    expect(h.requests).toEqual([{ key: SCENES.campaignSaga, data: {} }]);
    expect(view.ready?.()).toBe(false);
    expect(h.remembered).toEqual([]);
  });

  it("A, Enter and Space press skip while it plays and Continue after; B and Escape skip, then leave", async () => {
    const { view, press, painted } = await open(["skip"]);
    const rules = view.focus();
    expect(rules.primary?.()).toBe("skip");
    rules.onCancel?.();
    expect(painted().stage).toBe(UNLOCK_STAGE.done);
    const after = view.focus();
    expect(after.primary?.()).toBe("back");
    after.onCancel?.();
    await flush();
    expect(h.requests.at(-1)?.key).toBe(SCENES.campaignSaga);
    void press;
  });

  it("Continue opens the Cover of the next box's run in progress instead of signing a second one", async () => {
    h.summaries = [
      { id: "copy-1", campaignId: "aoa", status: "active", online: { role: "copy" } },
      { id: "run-7", campaignId: "aoa", status: "active" },
    ];
    const one = await open();
    one.press("continue");
    await flush();
    expect(h.requests.at(-1)).toEqual({ key: SCENES.campaignCover, data: { campaignId: "aoa", runId: "run-7" } });
  });

  it("a failed read of the runs still plays the splash, but leaves it unseen and Continue goes to the Saga", async () => {
    h.listFails = true;
    const one = await open();
    expect(h.remembered).toEqual([]);
    one.press("continue");
    await flush();
    expect(h.requests.at(-1)).toEqual({ key: SCENES.campaignSaga, data: {} });
  });

  it("a failed read of the saves, with a copy on the shelf, also leaves the splash unseen", async () => {
    h.savesFail = true;
    h.summaries = [{ id: "copy-1", campaignId: "next_evol", status: "won", online: { role: "copy" } }];
    await open();
    expect(h.remembered).toEqual([]);
  });
});
