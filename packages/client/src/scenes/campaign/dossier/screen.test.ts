// @vitest-environment happy-dom
/**
 * The Dossier screen of one visit: the load and its failures (not found, error, a refused Aftermath hand-over), each press (Back
 * once, tabs, seat, Edit deck, an issue), the focus rules (primary, cancel, tabs, blocked by Inspect), and a load that finishes
 * after the page went writes nothing.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  loads: [] as { resolve: (record: unknown) => void; reject: (error: unknown) => void }[],
  requests: [] as { key: string; data: unknown }[],
  accept: true,
  route: { kind: "none" } as { kind: string },
  inspect: false,
  missing: [] as { id: string; version: string }[],
  canHost: true,
  /** What `dossierFreshOf` answers: the last win's changes. */
  fresh: null as { attempts: number } | null,
}));

const RECORD = {
  id: "run-1",
  history: [],
  campaignId: "trors",
  name: "Run",
  box: "Box",
  status: "active",
  seats: [
    { seatNumber: 1, identityCardId: "h1" },
    { seatNumber: 2, identityCardId: "h2" },
  ],
  position: { resolved: { n1: "completed" } },
};

vi.mock("../../../session.js", () => ({
  appSession: () => ({ music: undefined }),
  campaignService: () => ({
    load: () => new Promise((resolve, reject) => h.loads.push({ resolve, reject })),
    definitionFor: () => ({ graph: { nodes: [{ id: "n1" }, { id: "n2" }] } }),
  }),
}));
vi.mock("../../../campaign/story.js", () => ({ storyFor: () => ({}) }));
vi.mock("../../../content/campaign-pool.js", () => ({ campaignCardsById: () => new Map() }));
vi.mock("../../../view/hero-names.js", () => ({ heroFaceDisplayName: (card: { name: string }) => card.name }));
vi.mock("../../../view/campaign-dossier-model.js", () => ({
  campaignDossierOverview: () => ({ seats: [] }),
  campaignDossierLog: () => ({ sections: [] }),
}));
vi.mock("../../../view/campaign-dossier-fresh.js", () => ({ dossierFreshOf: () => h.fresh }));
vi.mock("../../../view/campaign-list-model.js", () => ({ campaignRecordCanHost: () => h.canHost }));
vi.mock("../../../view/campaign-run-model.js", () => ({
  campaignRunModel: () => ({ issueNumber: 2, totalIssues: 5, issues: [] }),
  lostAtLineOf: () => null,
}));
vi.mock("../../../views/dossier/mc-dossier-page/mc-dossier-page.js", () => ({}));
vi.mock("./page-model.js", () => ({ dossierPageModelOf: (input: unknown) => input }));
vi.mock("../unfolded-game-route.js", () => ({ routeUnfoldedGame: async () => h.route }));
vi.mock("../../../live/campaign-room.js", () => ({ campaignRoomMods: () => [] }));
vi.mock("../../../live/campaign-room-host.js", () => ({ missingCampaignMods: () => h.missing }));
vi.mock("../../../packs/pack-registry.js", () => ({ loadedPacks: () => [] }));
vi.mock("../../../ui/transitions.js", () => ({
  requestScreenAsync: async (_scene: unknown, key: string, data: unknown) => {
    h.requests.push({ key, data });
    return h.accept;
  },
}));

const { DOSSIER_EVENT } = await import("../../../components/dossier/dossier.types.js");
const { RouteVisit } = await import("../../../router/route-visit.js");
const { RoutedCampaignHost } = await import("../../../views/campaign/mc-campaign-route/campaign-route-host.js");
const { campaignFrameOf } = await import("../../../view/campaign-frame.js");
const { SCENES } = await import("../../keys.js");
const { startDossierScreen } = await import("./screen.js");

afterEach(() => {
  h.loads.length = 0;
  h.requests.length = 0;
  h.accept = true;
  h.route = { kind: "none" };
  h.inspect = false;
  h.missing = [];
  h.canHost = true;
  h.fresh = null;
  localStorage.clear();
});

const flush = async (): Promise<void> => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

interface Painted {
  state: {
    status: string;
    tab: string;
    seatNumber: number;
    loaded: { campaignId: string } | null;
    notice: string | null;
    data: { copy?: true };
  };
}

function open(data: object = { runId: "run-1" }, edit = true) {
  const visit = new RouteVisit();
  const page = document.createElement("div") as unknown as HTMLElementTagNameMap["mc-dossier-page"];
  const redraw = vi.fn();
  const host = new RoutedCampaignHost<"mc-dossier-page">({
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
      new Map(edit ? [["edit-deck", { rect: { x: 0, y: 0, width: 1, height: 1 }, activate: () => undefined }]] : []),
  });
  const view = startDossierScreen({
    scene: {} as never,
    data: data as never,
    host,
    screen: { isActive: () => h.inspect } as never,
    hints: { glyph: () => null } as never,
  });
  const painted = (): Painted => {
    view.paint(page, {} as never, campaignFrameOf({ width: 1440, height: 900 }));
    return page.model as unknown as Painted;
  };
  const press = (detail: object): void => void page.dispatchEvent(new CustomEvent(DOSSIER_EVENT, { detail }));
  const loaded = async (record: unknown = RECORD): Promise<void> => {
    h.loads.shift()!.resolve(record);
    await flush();
  };
  return { visit, host, view, painted, press, redraw, loaded };
}

describe("the Dossier screen", () => {
  it("shows Loading, then the dossier once the run is read", async () => {
    const { painted, redraw, loaded } = open();
    expect(painted().state.status).toBe("loading");
    expect(painted().state.loaded).toBeNull();
    await loaded();
    expect(redraw).toHaveBeenCalled();
    expect(painted().state.loaded?.campaignId).toBe("trors");
  });

  it("marks the last win's changes on each tab until that tab has been open once", async () => {
    h.fresh = { attempts: 2 };
    const unseen = (painted: () => Painted) =>
      [...(painted().state.loaded as unknown as { unseen: Set<string> }).unseen].sort();
    const one = open();
    await one.loaded();
    expect(unseen(one.painted)).toEqual(["heroes", "issues", "log", "overview"]);
    one.press({ type: "tab", tab: "log" });
    // Seen now, but still marked for the rest of this visit.
    expect(unseen(one.painted)).toEqual(["heroes", "issues", "log", "overview"]);
    const two = open();
    await two.loaded();
    expect(unseen(two.painted)).toEqual(["heroes", "issues"]);
    h.fresh = { attempts: 3 };
    const three = open();
    await three.loaded();
    expect(unseen(three.painted)).toEqual(["heroes", "issues", "log", "overview"]);
  });

  it("opens on the tab and seat it was given, and falls back to the first seat when that one is not in the run", async () => {
    const one = open({ runId: "run-1", tab: "heroes", seatNumber: 2 });
    await one.loaded();
    expect(one.painted().state.tab).toBe("heroes");
    expect(one.painted().state.seatNumber).toBe(2);
    const two = open({ runId: "run-1", seatNumber: 9 });
    await two.loaded();
    expect(two.painted().state.seatNumber).toBe(1);
  });

  it("says a missing run plainly, and a failed read offers Try again", async () => {
    const one = open();
    h.loads.shift()!.resolve(null);
    await flush();
    expect(one.painted().state.status).toBe("notFound");
    const two = open();
    h.loads.shift()!.reject(new Error("storage"));
    await flush();
    expect(two.painted().state.status).toBe("error");
    two.press({ type: "retry" });
    expect(two.painted().state.status).toBe("loading");
    expect(h.loads).toHaveLength(1);
    await two.loaded();
    expect(two.painted().state.loaded).not.toBeNull();
  });

  it("a recovered finished game that would not hand over says so, and one that handed over draws nothing", async () => {
    h.route = { kind: "refused" };
    const one = open();
    await one.loaded();
    expect(one.painted().state.status).toBe("refused");
    expect(one.painted().state.loaded).toBeNull();
    h.route = { kind: "routed" };
    const two = open();
    await two.loaded();
    expect(two.painted().state.loaded).toBeNull();
    expect(two.painted().state.status).toBe("loading");
  });

  it("Back goes to this run's cover once; a second press while leaving does nothing", async () => {
    const { press, host, loaded } = open();
    await loaded();
    press({ type: "back" });
    press({ type: "back" });
    await flush();
    expect(h.requests).toEqual([{ key: SCENES.campaignCover, data: { campaignId: "trors", runId: "run-1" } }]);
    expect(host.signal.aborted).toBe(true);
  });

  it("Back from a run that never loaded goes to the shelf", async () => {
    const { press } = open();
    press({ type: "back" });
    await flush();
    expect(h.requests).toEqual([{ key: SCENES.campaignSaga, data: undefined }]);
  });

  it("opened from the Rewind page, Back returns there, after a deck edit too", async () => {
    const returnTo = { key: SCENES.campaignRewind, data: { runId: "run-1", nodeId: "n1" } };
    const edit = open({ runId: "run-1", tab: "heroes", seatNumber: 2, returnTo });
    await edit.loaded();
    edit.press({ type: "edit-deck" });
    await flush();
    expect(h.requests.at(-1)?.data).toMatchObject({
      returnTo: { key: SCENES.campaignDossier, data: { seatNumber: 2, returnTo } },
    });
    const back = open({ runId: "run-1", returnTo });
    await back.loaded();
    back.press({ type: "back" });
    await flush();
    expect(h.requests.at(-1)).toEqual(returnTo);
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

  it("tabs, seats, Edit deck and an issue do what the page says", async () => {
    const { press, painted, loaded } = open();
    await loaded();
    press({ type: "tab", tab: "log" });
    expect(painted().state.tab).toBe("log");
    press({ type: "seat", seat: 2 });
    expect(painted().state.seatNumber).toBe(2);
    press({ type: "edit-deck" });
    await flush();
    expect(h.requests.at(-1)).toEqual({
      key: SCENES.campaignDeckEdit,
      data: {
        runId: "run-1",
        seatNumber: 2,
        returnTo: { key: SCENES.campaignDossier, data: { runId: "run-1", tab: "heroes", seatNumber: 2 } },
      },
    });
  });

  it("an issue row opens its Issue", async () => {
    const { press, loaded } = open();
    await loaded();
    press({ type: "issue", nodeId: "n1" });
    await flush();
    expect(h.requests).toEqual([{ key: SCENES.campaignIssue, data: { runId: "run-1", nodeId: "n1" } }]);
  });

  it("B leaves, Start takes Edit deck when it is there, and the shoulders step the tabs round", async () => {
    const one = open();
    await one.loaded();
    const focus = one.view.focus();
    expect(focus.primary?.()).toBe("edit-deck");
    focus.onTab?.(1);
    expect(one.painted().state.tab).toBe("log");
    focus.onTab?.(-1);
    focus.onTab?.(-1);
    expect(one.painted().state.tab).toBe("issues");
    focus.onTab?.(1);
    expect(one.painted().state.tab).toBe("overview");
    focus.onCancel?.();
    await flush();
    expect(h.requests.at(-1)?.key).toBe(SCENES.campaignCover);
    expect(open({ runId: "run-1" }, false).view.focus().primary?.()).toBeNull();
  });

  it("the shoulders do nothing before the run is read, and Inspect blocks the page's keys", async () => {
    const { view, painted } = open();
    view.focus().onTab?.(1);
    expect(painted().state.tab).toBe("overview");
    expect(view.focus().blocked?.()).toBe(false);
    h.inspect = true;
    expect(view.focus().blocked?.()).toBe(true);
  });

  it("a read that finishes after the page went writes nothing", async () => {
    const { visit, painted, redraw } = open();
    redraw.mockClear();
    visit.end();
    h.loads.shift()!.resolve(RECORD);
    await flush();
    expect(redraw).not.toHaveBeenCalled();
    expect(painted().state.loaded).toBeNull();
  });

  describe("a stored online copy", () => {
    const COPY = { ...RECORD, online: { role: "copy", runId: "run-1", hostName: "Olga", seatNumber: 2 } };

    it("is read-only: no edit, no hero switch, no issue; Back goes to the Saga", async () => {
      const { press, painted, loaded } = open({ runId: "run-1", copy: true });
      await loaded(COPY);
      expect(painted().state.loaded).toMatchObject({ copy: { hostName: "Olga", seatNumber: 2 } });
      press({ type: "edit-deck" });
      press({ type: "switch-hero" });
      press({ type: "issue", nodeId: "n1" });
      await flush();
      expect(h.requests).toEqual([]);
      press({ type: "back" });
      await flush();
      expect(h.requests).toEqual([{ key: SCENES.campaignSaga, data: undefined }]);
    });

    it("has no Issues tab, and one opened without the Saga's flag still reads as a copy", async () => {
      const { view, painted, loaded } = open({ runId: "run-1" });
      await loaded(COPY);
      expect(painted().state.data.copy).toBe(true);
      const focus = view.focus();
      focus.onTab?.(-1);
      expect(painted().state.tab).toBe("heroes");
    });

    it("Continue online opens Play online as a host for this run", async () => {
      const { press, loaded } = open({ runId: "run-1", copy: true });
      await loaded(COPY);
      press({ type: "continue-online" });
      await vi.waitFor(() =>
        expect(h.requests).toEqual([{ key: SCENES.online, data: { intent: "host", hostRun: "run-1" } }]),
      );
    });

    it("an incompatible copy (the run picker would not host it) offers no Continue online and goes nowhere", async () => {
      h.canHost = false;
      const { press, painted, loaded } = open({ runId: "run-1", copy: true });
      await loaded(COPY);
      expect(painted().state.loaded).toMatchObject({ copy: { hostName: "Olga" }, canHost: false });
      press({ type: "continue-online" });
      await flush();
      expect(h.requests).toEqual([]);
    });

    it("says so, and goes nowhere, when sync kept the copy against the player's own run on another device", async () => {
      const { press, painted, loaded } = open({ runId: "run-1", copy: true });
      await loaded({ ...COPY, online: { ...COPY.online, cloudRun: "held" } });
      press({ type: "continue-online" });
      await vi.waitFor(() =>
        expect(painted().state.notice).toBe(
          "Your own run of this campaign is on another of your devices. Continue it there, or replace this copy from a table.",
        ),
      );
      expect(h.requests).toEqual([]);
    });

    it("says so, and goes nowhere, when a pack the copy needs is not installed", async () => {
      h.missing = [{ id: "mod", version: "1" }];
      const { press, painted, loaded } = open({ runId: "run-1", copy: true });
      await loaded(COPY);
      press({ type: "continue-online" });
      await vi.waitFor(() =>
        expect(painted().state.notice).toBe("This campaign needs a pack that is not installed on this device."),
      );
      expect(h.requests).toEqual([]);
    });
  });
});
