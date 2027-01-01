// @vitest-environment happy-dom
/**
 * The Saga screen of one visit: the load and its failure, each press (Back once, a featured volume, the big button, Start
 * over's two taps and its archive), the focus rules, and a read that finishes after the page went writes nothing.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  closed: false,
  splash: null as { campaignId: string; expertRun: boolean; expertAlreadyOpen: boolean } | null,
  lists: [] as { resolve: (v: unknown) => void; reject: (e: unknown) => void }[],
  requests: [] as { key: string; data: unknown }[],
  accept: true,
  active: new Set<string>(),
  abandons: [] as { resolve: () => void; reject: (e: unknown) => void }[],
  cta: [] as string[],
  deleted: [] as string[],
  deleteFails: false,
}));

const ROWS = [
  { volume: { number: 1, campaignId: "trors", custom: false }, runId: "run-1", status: "active" },
  { volume: { number: 2, campaignId: "other", custom: false }, runId: null, status: "fresh" },
];

vi.mock("../../../session.js", () => ({
  appSession: () => ({ store: { listSaves: async () => [] } }),
  campaignService: () => ({
    storage: { list: () => new Promise((resolve, reject) => h.lists.push({ resolve, reject })) },
    deleteCopy: async (id: string) => {
      if (h.deleteFails) throw new Error("disk");
      h.deleted.push(id);
      return true;
    },
  }),
}));
vi.mock("../shared/archive-run.js", () => ({
  archiveRunOf: () => new Promise<void>((resolve, reject) => h.abandons.push({ resolve, reject })),
}));
vi.mock("./unlock-splash.js", () => ({ unseenSplashFor: () => h.splash, wonAtOf: () => () => 0 }));
vi.mock("../../../progression/progression.js", () => ({
  refreshUnlocks: async () => true,
  unlocks: () => ({ campaignLock: () => null, campaignManual: () => false, campaignClosed: () => h.closed }),
}));
vi.mock("../../../packs/pack-registry.js", () => ({
  loadedPacks: () => [],
  onLoadedPacksChange: () => () => undefined,
}));
vi.mock("../../../campaign/pack-campaigns.js", () => ({
  CUSTOM_VOLUME_BASE: 101,
  customSagaVolumes: () => [],
  packRunDefinition: () => undefined,
}));
vi.mock("../../../packs/catalog.js", () => ({ cachedCatalog: () => undefined }));
vi.mock("../../../content/campaign-pool.js", () => ({ campaignCardsById: () => new Map() }));
vi.mock("../../../view/hero-names.js", () => ({ cardDisplayName: () => "" }));
vi.mock("../../../view/campaign-saga-model.js", () => ({
  campaignSagaRows: () => ROWS,
  defaultFeaturedVolume: () => 1,
}));
vi.mock("../../../view/campaign-saga-copy.js", () => ({
  altsOf: (_row: unknown, confirm: boolean) => [{ enabled: true, action: "startOver", confirm }],
}));
vi.mock("../../../platform/saga-view.js", () => ({ rememberSagaVolumesView: () => undefined }));
vi.mock("../../../language-change.js", () => ({ onLanguageChange: () => () => undefined }));
vi.mock("../../../dom/busy-gate.js", () => ({ gatePanels: () => undefined }));
vi.mock("../../../views/saga/mc-saga-page/mc-saga-page.js", () => ({}));
vi.mock("./page-model.js", () => ({
  sagaPageModelOf: (input: unknown) => input,
  stackedViewOf: () => "grid",
}));
vi.mock("./models.js", () => ({ ctaOfRow: () => ({ enabled: true, action: "continue" }) }));
vi.mock("./actions.js", () => ({
  pressCta: (_screen: unknown, row: { runId: string }, _cta: unknown, go: (k: string, d: object) => void) => {
    h.cta.push(row.runId);
    go("CampaignCover", { runId: row.runId });
  },
  pressAlt: (row: unknown, _alt: unknown, _go: unknown, startOver: (row: unknown) => void) => startOver(row),
}));
vi.mock("../start-route.js", () => ({
  campaignStartTarget: () => ({ key: "CampaignRoster", data: { campaignId: "trors" } }),
}));
vi.mock("../../../ui/transitions.js", () => ({
  requestScreenAsync: async (_scene: unknown, key: string, data: unknown) => {
    h.requests.push({ key, data });
    return h.accept;
  },
}));

const { SAGA_EVENT } = await import("../../../components/saga/saga.types.js");
const { RouteVisit } = await import("../../../router/route-visit.js");
const { RoutedCampaignHost } = await import("../../../views/campaign/mc-campaign-route/campaign-route-host.js");
const { campaignFrameOf } = await import("../../../view/campaign-frame.js");
const { SCENES } = await import("../../keys.js");
const { startSagaScreen } = await import("./screen.js");

afterEach(() => {
  h.lists.length = 0;
  h.requests.length = 0;
  h.abandons.length = 0;
  h.cta.length = 0;
  h.deleted.length = 0;
  h.deleteFails = false;
  h.active.clear();
  h.accept = true;
  h.splash = null;
  h.closed = false;
});

const flush = async (): Promise<void> => {
  for (let i = 0; i < 12; i++) await Promise.resolve();
};

interface Painted {
  state: {
    rows: unknown[];
    copies: { id: string; copy: { hostName: string | null; seatNumber: number | null } | null }[];
    confirmDelete: string | null;
    loadFailed: boolean;
    featured: number;
    confirmAbandon: boolean;
    error: string | null;
  };
}

function open() {
  const visit = new RouteVisit();
  const page = document.createElement("div") as unknown as HTMLElementTagNameMap["mc-saga-page"];
  const redraw = vi.fn();
  const stops = new Map([["cta", { rect: { x: 0, y: 0, width: 1, height: 1 }, activate: () => undefined }]]);
  const host = new RoutedCampaignHost<"mc-saga-page">({
    visit,
    sceneUp: () => true,
    element: page,
    leases: {} as never,
    frame: () => campaignFrameOf({ width: 1440, height: 900 }),
    ready: () => true,
    redraw,
    settled: async () => true,
    focus: { focus: () => undefined, focused: null },
    stops: () => stops as never,
  });
  const view = startSagaScreen({
    scene: {} as never,
    data: {},
    host,
    screen: { isActive: (key: string) => h.active.has(key) } as never,
    hints: { glyph: () => null } as never,
  });
  const painted = (): Painted => {
    view.paint(page, {} as never, campaignFrameOf({ width: 1440, height: 900 }));
    return page.model as unknown as Painted;
  };
  const press = (detail: object): void => void page.dispatchEvent(new CustomEvent(SAGA_EVENT, { detail }));
  const shelf = async (): Promise<void> => {
    h.lists.shift()!.resolve([]);
    await flush();
  };
  return { visit, host, view, painted, press, redraw, shelf };
}

describe("the Saga screen", () => {
  it("plays an unlock splash never seen once the shelf is read, and nothing when there is none (#1524)", async () => {
    const quiet = open();
    await quiet.shelf();
    expect(h.requests).toEqual([]);
    h.splash = { campaignId: "trors", expertRun: false, expertAlreadyOpen: false };
    const { shelf } = open();
    expect(h.requests).toEqual([]);
    await shelf();
    expect(h.requests).toEqual([{ key: SCENES.campaignUnlocks, data: h.splash }]);
  });

  it("is not ready until the shelf is read, then paints it", async () => {
    const { view, shelf, painted, redraw } = open();
    expect(view.ready?.()).toBe(false);
    await shelf();
    expect(redraw).toHaveBeenCalled();
    expect(view.ready?.()).toBe(true);
    expect(painted().state.rows).toHaveLength(2);
  });

  it("offers Try again after a failed first read, and reads again", async () => {
    const { view, painted, press } = open();
    h.lists.shift()!.reject(new Error("storage"));
    await flush();
    expect(view.ready?.()).toBe(true);
    expect(painted().state.loadFailed).toBe(true);
    press({ type: "retry" });
    expect(h.lists).toHaveLength(1);
  });

  it("Back leaves for the title once; a second press while leaving does nothing", async () => {
    const { press, host, shelf } = open();
    await shelf();
    press({ type: "back" });
    press({ type: "back" });
    await flush();
    expect(h.requests).toEqual([{ key: SCENES.title, data: {} }]);
    expect(host.signal.aborted).toBe(true);
  });

  it("a refused Back gives the page back", async () => {
    h.accept = false;
    const { press, host, shelf } = open();
    await shelf();
    press({ type: "back" });
    await flush();
    expect(host.leaving).toBe(false);
    press({ type: "back" });
    await flush();
    expect(h.requests).toHaveLength(2);
  });

  it("a volume tile features it, and the big button acts on the featured row", async () => {
    const { press, painted, shelf } = open();
    await shelf();
    press({ type: "volume", number: 2 });
    expect(painted().state.featured).toBe(2);
    press({ type: "cta" });
    await flush();
    expect(h.cta).toEqual([null]);
    expect(h.requests.at(-1)?.key).toBe("CampaignCover");
  });

  it("Start over asks twice; the second archives the run, reads the shelf again and opens the roster", async () => {
    const { press, painted, shelf, view } = open();
    await shelf();
    press({ type: "alt", index: 0 });
    expect(painted().state.confirmAbandon).toBe(true);
    expect(h.abandons).toHaveLength(0);
    press({ type: "alt", index: 0 });
    expect(painted().state.confirmAbandon).toBe(false);
    expect(h.abandons).toHaveLength(1);
    // Nothing takes a press while it is archived: a third tap archives nothing.
    expect(view.focus().blocked?.()).toBe(true);
    press({ type: "alt", index: 0 });
    expect(h.abandons).toHaveLength(1);
    h.abandons[0]!.resolve();
    await flush();
    expect(h.requests.at(-1)).toEqual({ key: "CampaignRoster", data: { campaignId: "trors" } });
  });

  it("Start over archives nothing once the campaign was switched off after the shelf was read (#1833)", async () => {
    const { press, shelf } = open();
    await shelf();
    press({ type: "alt", index: 0 });
    h.closed = true;
    press({ type: "alt", index: 0 });
    await flush();
    expect(h.abandons).toHaveLength(0);
    expect(h.requests).toEqual([]);
  });

  it("an archive that fails gives the page back with the line", async () => {
    const { press, painted, shelf, view } = open();
    await shelf();
    press({ type: "alt", index: 0 });
    press({ type: "alt", index: 0 });
    h.abandons[0]!.reject(new Error("disk"));
    await flush();
    expect(view.focus().blocked?.()).toBe(false);
    expect(painted().state.error).not.toBeNull();
    expect(h.requests).toHaveLength(0);
  });

  it("B leaves, Start takes the big button, and a confirm overlay blocks input", async () => {
    const { view, shelf } = open();
    await shelf();
    const focus = view.focus();
    expect(focus.primary?.()).toBe("cta");
    expect(focus.blocked?.()).toBe(false);
    h.active.add(SCENES.unlockConfirm);
    expect(focus.blocked?.()).toBe(true);
    focus.onCancel?.();
    await flush();
    expect(h.requests.at(-1)?.key).toBe(SCENES.title);
  });

  it("arranges the stops in the Saga's order, the rest after", () => {
    const { view } = open();
    expect(view.arrange?.(["vol-1", "retry", "cta", "back"])).toEqual(["back", "cta", "retry", "vol-1"]);
  });

  it("a read that finishes after the page went writes nothing", async () => {
    const { visit, view, redraw, shelf } = open();
    visit.end();
    await shelf();
    expect(redraw).not.toHaveBeenCalled();
    expect(view.ready?.()).toBe(false);
  });

  describe("online copies", () => {
    const COPY = {
      id: "copy-1",
      campaignId: "trors",
      name: "Run",
      box: "MC10",
      status: "active",
      modes: {},
      position: { nextNodeId: "n1", resolved: {}, progress: {} },
      seats: [],
      schema: 1,
      definitionVersion: 1,
      online: { role: "copy", runId: "copy-1", hostName: "Olga", seatNumber: 2 },
    };

    it("lists the stored copies from the same read of the shelf", async () => {
      const { painted } = open();
      h.lists.shift()!.resolve([COPY]);
      await flush();
      expect(painted().state.copies).toMatchObject([{ id: "copy-1", copy: { hostName: "Olga", seatNumber: 2 } }]);
    });

    it("Open on a copy asks for its read-only Dossier", async () => {
      const { press, shelf } = open();
      await shelf();
      press({ type: "copy", runId: "copy-1" });
      await flush();
      expect(h.requests).toEqual([{ key: SCENES.campaignDossier, data: { runId: "copy-1", copy: true } }]);
    });

    it("Delete asks twice, then deletes the copy and reads the shelf again", async () => {
      const { painted, press } = open();
      h.lists.shift()!.resolve([COPY]);
      await flush();
      press({ type: "delete-copy", runId: "copy-1" });
      expect(painted().state.confirmDelete).toBe("copy-1");
      expect(h.deleted).toEqual([]);
      press({ type: "delete-copy", runId: "copy-1" });
      await flush();
      expect(h.deleted).toEqual(["copy-1"]);
      expect(h.lists).toHaveLength(1);
      h.lists.shift()!.resolve([]);
      await flush();
      expect(painted().state.copies).toEqual([]);
      expect(painted().state.confirmDelete).toBeNull();
    });

    it("another press takes the first Delete tap back", async () => {
      const { painted, press } = open();
      h.lists.shift()!.resolve([COPY]);
      await flush();
      press({ type: "delete-copy", runId: "copy-1" });
      press({ type: "volume", number: 2 });
      expect(painted().state.confirmDelete).toBeNull();
      press({ type: "delete-copy", runId: "copy-1" });
      await flush();
      expect(h.deleted).toEqual([]);
    });

    it("a delete that fails says so and keeps the copy", async () => {
      h.deleteFails = true;
      const { painted, press } = open();
      h.lists.shift()!.resolve([COPY]);
      await flush();
      press({ type: "delete-copy", runId: "copy-1" });
      press({ type: "delete-copy", runId: "copy-1" });
      await flush();
      h.lists.shift()?.resolve([COPY]);
      await flush();
      expect(painted().state.error).toBe("That online copy could not be deleted. Try again.");
      expect(painted().state.copies).toHaveLength(1);
    });
  });
});
