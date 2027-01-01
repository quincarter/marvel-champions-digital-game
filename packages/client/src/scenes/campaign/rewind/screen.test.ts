// @vitest-environment happy-dom
/**
 * The Rewind screen of one visit: the load and its failure, each press (Rewind, Same hands, Edit decks, Back to the saga,
 * Try again), the focus rules, and a load that finishes after the page went writes nothing.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  records: [] as ((record: unknown) => void)[],
  requests: [] as { key: string; data: unknown }[],
  interludes: [] as string[],
  accept: true,
  villain: "villain.webp" as string | null,
  decoded: true,
  stops: ["rewind"] as string[],
}));

vi.mock("../../../session.js", () => ({
  campaignService: () => ({
    load: () => new Promise((resolve) => h.records.push(resolve)),
    definitionFor: () => ({ graph: { nodes: [{ id: "n1" }, { id: "n2" }] } }),
  }),
  appSession: () => ({
    music: { playInterlude: (id: string) => h.interludes.push(id) },
    settings: { reducedMotion: false },
  }),
}));
vi.mock("../../../campaign/box-art.js", () => ({ campaignVillainArt: () => h.villain }));
vi.mock("../../../campaign/story.js", () => ({ issueNumberOf: () => 2 }));
vi.mock("../../../content/campaign-pool.js", () => ({ campaignCardsById: () => new Map() }));
vi.mock("../../../view/campaign-rewind-model.js", () => ({
  rewindViewOf: () => ({ replaySeed: 77 }),
}));
vi.mock("../../../views/rewind/mc-rewind-page/mc-rewind-page.js", () => ({}));
vi.mock("./page-model.js", () => ({
  rewindPageModelOf: (input: unknown) => input,
  printedPagePicture: () => "page.webp",
}));
vi.mock("../../../ui/transitions.js", () => ({
  requestScreenAsync: async (_scene: unknown, key: string, data: unknown) => {
    h.requests.push({ key, data });
    return h.accept;
  },
}));

const { REWIND_EVENT } = await import("../../../components/rewind/rewind.types.js");
const { RouteVisit } = await import("../../../router/route-visit.js");
const { RoutedCampaignHost } = await import("../../../views/campaign/mc-campaign-route/campaign-route-host.js");
const { campaignFrameOf } = await import("../../../view/campaign-frame.js");
const { SCENES } = await import("../../keys.js");
const { startRewindScreen } = await import("./screen.js");
const { editDecksWay } = await import("./ways-on.js");

/** The villain's picture, there at once or not at all. */
vi.stubGlobal(
  "Image",
  class {
    src = "";
    decode = () => (h.decoded ? Promise.resolve() : Promise.reject(new Error("no picture")));
  },
);

afterEach(() => {
  h.villain = "villain.webp";
  h.decoded = true;
  h.records.length = 0;
  h.requests.length = 0;
  h.interludes.length = 0;
  h.accept = true;
  h.stops = ["rewind"];
});

const flush = async (): Promise<void> => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};

interface Painted {
  status: { kind: string; retry?: boolean } | null;
  view: { replaySeed: number } | null;
  tearing: boolean;
}

const RECORD = { id: "run-1", campaignId: "trors", seats: [{ seatNumber: 3 }], history: [] as unknown[] };

function open(fresh = false) {
  const visit = new RouteVisit();
  const page = document.createElement("div") as unknown as HTMLElementTagNameMap["mc-rewind-page"];
  const redraw = vi.fn();
  const host = new RoutedCampaignHost<"mc-rewind-page">({
    visit,
    sceneUp: () => true,
    element: page,
    leases: { image: (src: string | null) => ({ src }) } as never,
    frame: () => campaignFrameOf({ width: 1440, height: 900 }),
    ready: () => true,
    redraw,
    settled: async () => true,
    focus: { focus: () => undefined, focused: null },
    stops: () =>
      new Map(h.stops.map((key) => [key, { rect: { x: 0, y: 0, width: 1, height: 1 }, activate: () => undefined }])),
  });
  const view = startRewindScreen({
    scene: {} as never,
    data: { runId: "run-1", nodeId: "n2", ...(fresh ? { fresh } : {}) },
    host,
    screen: {} as never,
    hints: { glyph: () => null } as never,
  });
  const painted = (): Painted => {
    view.paint(page, {} as never, campaignFrameOf({ width: 1440, height: 900 }));
    return page.model as unknown as Painted;
  };
  const press = (detail: object): void => void page.dispatchEvent(new CustomEvent(REWIND_EVENT, { detail }));
  const loaded = async (record: object = RECORD): Promise<void> => {
    h.records.shift()!(record);
    await flush();
  };
  return { visit, host, view, page, painted, press, redraw, loaded };
}

describe("the Rewind screen", () => {
  it("shows Loading, then the rewind once the run is read, and starts the interlude", async () => {
    const { painted, redraw, loaded } = open();
    expect(painted().status).toEqual({ kind: "loading" });
    await loaded();
    expect(redraw).toHaveBeenCalled();
    expect(painted().status).toBeNull();
    expect(painted().view).toEqual({ replaySeed: 77 });
    expect(h.interludes).toEqual(["trors"]);
  });

  it("tears once for a loss just now, never for the same loss again or for a visit from the run", async () => {
    const tears: boolean[] = [];
    for (const fresh of [false, true, true]) {
      const one = open(fresh);
      await one.loaded();
      tears.push(one.painted().tearing);
    }
    expect(tears).toEqual([false, true, false]);
  });

  it("holds the keys and the pad while the page says the tear covers it", () => {
    const { view, page } = open(true);
    const blocked = view.focus().blocked!;
    Object.assign(page, { covered: true });
    expect(blocked()).toBe(true);
    Object.assign(page, { covered: false });
    expect(blocked()).toBe(false);
  });

  it("skips the tear when there is no villain to come through it", async () => {
    const another = { ...RECORD, id: "run-2" };
    h.villain = null;
    const bare = open(true);
    await bare.loaded(another);
    expect(bare.painted().tearing).toBe(false);
    h.villain = "villain.webp";
    h.decoded = false;
    const broken = open(true);
    await broken.loaded({ ...RECORD, id: "run-3" });
    expect(broken.painted().tearing).toBe(false);
    // The page has been seen by now: a picture that comes later does not bring the tear back.
    h.decoded = true;
    const back = open(true);
    await back.loaded({ ...RECORD, id: "run-3" });
    expect(back.painted().tearing).toBe(false);
  });

  it("says a missing run plainly, and offers Try again after a failed read", async () => {
    const one = open();
    h.records.shift()!(null);
    await flush();
    expect(one.painted().status).toMatchObject({ kind: "error", retry: false });
    const two = open();
    h.records.shift()!(null);
    await flush();
    two.press({ type: "retry" });
    expect(two.painted().status).toEqual({ kind: "loading" });
    expect(h.records).toHaveLength(1);
  });

  it("Back to the saga leaves once; a second press while leaving does nothing", async () => {
    const { press, host } = open();
    press({ type: "saga" });
    press({ type: "back" });
    await flush();
    expect(h.requests).toEqual([{ key: SCENES.campaignSaga, data: undefined }]);
    expect(host.signal.aborted).toBe(true);
  });

  it("a refused hand-over gives the page back", async () => {
    h.accept = false;
    const { press, host } = open();
    press({ type: "saga" });
    await flush();
    expect(host.leaving).toBe(false);
    press({ type: "saga" });
    await flush();
    expect(h.requests).toHaveLength(2);
  });

  it("Rewind and Same hands open the Briefing, the second with the lost attempt's seed", async () => {
    const one = open();
    await one.loaded();
    one.press({ type: "rewind" });
    await flush();
    expect(h.requests.at(-1)).toEqual({ key: SCENES.campaignBriefing, data: { runId: "run-1" } });
    const two = open();
    await two.loaded();
    two.press({ type: "same-hands" });
    await flush();
    expect(h.requests.at(-1)).toEqual({ key: SCENES.campaignBriefing, data: { runId: "run-1", replaySeed: 77 } });
  });

  it("Rewind does nothing before the run is read", async () => {
    const { press } = open();
    press({ type: "rewind" });
    await flush();
    expect(h.requests).toEqual([]);
  });

  it("Edit decks opens the first seat's deck and returns here", async () => {
    const { press, loaded } = open();
    await loaded();
    press({ type: "edit-decks" });
    await flush();
    expect(h.requests.at(-1)).toEqual({
      key: SCENES.campaignDeckEdit,
      data: {
        runId: "run-1",
        seatNumber: 3,
        returnTo: { key: SCENES.campaignRewind, data: { runId: "run-1", nodeId: "n2" } },
      },
    });
  });

  it("Edit decks with several heroes opens the page that has every hero's deck", () => {
    const seats = [{ seatNumber: 1 }, { seatNumber: 2 }];
    expect(editDecksWay({ id: "run-1", seats } as never, { runId: "run-1", nodeId: "n2" })).toEqual({
      key: SCENES.campaignDossier,
      data: {
        runId: "run-1",
        tab: "heroes",
        seatNumber: 1,
        returnTo: { key: SCENES.campaignRewind, data: { runId: "run-1", nodeId: "n2" } },
      },
    });
  });

  it("B shelves the run, and Start takes Rewind, then the saga, then Try again", async () => {
    const { view } = open();
    const focus = view.focus();
    expect(focus.primary?.()).toBe("rewind");
    h.stops = ["saga", "retry"];
    expect(focus.primary?.()).toBe("saga");
    h.stops = ["retry"];
    expect(focus.primary?.()).toBe("retry");
    h.stops = [];
    expect(focus.primary?.()).toBeNull();
    focus.onCancel?.();
    await flush();
    expect(h.requests.at(-1)?.key).toBe(SCENES.campaignSaga);
  });

  it("a read that finishes after the page went writes nothing", async () => {
    const { visit, painted, redraw } = open();
    visit.end();
    h.records.shift()!(RECORD);
    await flush();
    expect(redraw).not.toHaveBeenCalled();
    expect(h.interludes).toEqual([]);
    expect(painted().status).toEqual({ kind: "loading" });
  });
});
