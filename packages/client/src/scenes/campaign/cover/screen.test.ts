// @vitest-environment happy-dom
/**
 * The Cover screen of one visit: the load (and a missing, failed or unfolded-game read), each press (Back once, a refused
 * hand-over, Try again), the focus rules, a language switch, and a load that finishes after the page went writes nothing.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

interface Read {
  resolve(record: unknown): void;
  reject(error: unknown): void;
}

const h = vi.hoisted(() => ({
  reads: [] as Read[],
  requests: [] as { key: string; data: unknown }[],
  accept: true,
  unfolded: "none" as "none" | "routed" | "refused",
  languageListeners: [] as (() => void)[],
}));

vi.mock("../../../progression/progression.js", () => ({ unlocks: () => ({ campaignClosed: () => false }) }));
vi.mock("@mc/ui", () => ({}));
vi.mock("../../../session.js", () => ({
  campaignService: () => ({
    load: () => new Promise((resolve, reject) => h.reads.push({ resolve, reject })),
    storage: { list: async () => [] },
    previewNextChoice: async () => null,
  }),
}));
vi.mock("../../../campaign/pack-campaigns.js", () => ({
  campaignDefinitionIn: () => ({}),
  campaignRecordOf: () => ({ boxCode: "MC10", name: "The Rise of Red Skull" }),
}));
vi.mock("../../../content/campaign-pool.js", () => ({ campaignCardsById: () => new Map() }));
vi.mock("../../../view/campaign-cover-model.js", () => ({
  coverModelOf: (input: { campaignId: string; name: string }) => ({ campaignId: input.campaignId, name: input.name }),
}));
vi.mock("../../../view/campaign-dossier-model.js", () => ({ walletFieldsOf: () => null }));
vi.mock("../../../view/campaign-market-model.js", () => ({ isMarketPendingChoice: () => false }));
vi.mock("../../../view/campaign-saga-model.js", () => ({ wonStandardOf: () => false }));
vi.mock("../../../view/hero-names.js", () => ({ cardDisplayName: () => "" }));
vi.mock("../../../language-change.js", () => ({
  onLanguageChange: (listener: () => void) => {
    h.languageListeners.push(listener);
    return () => undefined;
  },
}));
vi.mock("../../../views/cover/mc-cover-page/mc-cover-page.js", () => ({}));
vi.mock("./page-model.js", () => ({
  coverPageModelOf: (model: unknown, _frame: unknown, _leases: unknown, _glyphs: unknown, problem: unknown) => ({
    model,
    problem,
  }),
}));
vi.mock("./actions.js", () => ({
  targetOf: (event: { type: string }, _model: unknown, runId: string | null) =>
    event.type === "retry" ? null : { key: `to-${event.type}`, data: { runId } },
}));
vi.mock("../unfolded-game-route.js", () => ({
  routeUnfoldedGame: async () =>
    h.unfolded === "none"
      ? { kind: "none" }
      : h.unfolded === "routed"
        ? { kind: "routed" }
        : { kind: "refused", gameId: "g1", error: "refused" },
}));
vi.mock("../../../ui/transitions.js", () => ({
  requestScreenAsync: async (_scene: unknown, key: string, data: unknown) => {
    h.requests.push({ key, data });
    return h.accept;
  },
}));

const { COVER_EVENT } = await import("../../../components/cover/cover.types.js");
const { RouteVisit } = await import("../../../router/route-visit.js");
const { RoutedCampaignHost } = await import("../../../views/campaign/mc-campaign-route/campaign-route-host.js");
const { campaignFrameOf } = await import("../../../view/campaign-frame.js");
const { SCENES } = await import("../../keys.js");
const { startCoverScreen } = await import("./screen.js");

afterEach(() => {
  h.reads.length = 0;
  h.requests.length = 0;
  h.languageListeners.length = 0;
  h.accept = true;
  h.unfolded = "none";
});

const flush = async (): Promise<void> => {
  for (let i = 0; i < 40; i++) await Promise.resolve();
};

interface Painted {
  model: { campaignId: string } | undefined;
  problem: string | null | undefined;
}

function open(runId: string | null = "run-1") {
  const visit = new RouteVisit();
  const page = document.createElement("div") as unknown as HTMLElementTagNameMap["mc-cover-page"];
  const redraw = vi.fn();
  const host = new RoutedCampaignHost<"mc-cover-page">({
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
  const view = startCoverScreen({
    scene: {} as never,
    data: runId === null ? { campaignId: "trors" } : { campaignId: "trors", runId },
    host,
    screen: {} as never,
    hints: { glyph: () => null } as never,
  });
  const painted = (): Painted => {
    view.paint(page, {} as never, campaignFrameOf({ width: 1440, height: 900 }));
    return (page.model ?? {}) as unknown as Painted;
  };
  const press = (type: string): void => void page.dispatchEvent(new CustomEvent(COVER_EVENT, { detail: { type } }));
  return { visit, host, view, painted, press, redraw };
}

describe("the Cover screen", () => {
  it("draws nothing until the run is read, then the cover", async () => {
    const { view, painted, redraw } = open();
    expect(view.ready?.()).toBe(false);
    expect(painted().model).toBeUndefined();
    h.reads.shift()!.resolve({ id: "run-1", position: { nextNodeId: null }, attempt: null });
    await flush();
    expect(redraw).toHaveBeenCalled();
    expect(view.ready?.()).toBe(true);
    expect(painted()).toEqual({ model: { campaignId: "trors", name: "The Rise of Red Skull" }, problem: null });
  });

  it("a Cover opened with no run is the fresh volume; a run with no save is a missing save", async () => {
    const fresh = open(null);
    // No run id: nothing to read from the save.
    expect(h.reads).toHaveLength(0);
    await flush();
    expect(fresh.painted().problem).toBeNull();
    const missing = open();
    h.reads.shift()!.resolve(null);
    await flush();
    expect(missing.painted().problem).toBe("missing");
  });

  it("a failed read shows the error, and Try again reads it again", async () => {
    const { painted, press } = open();
    h.reads.shift()!.reject(new Error("storage"));
    await flush();
    expect(painted().problem).toBe("error");
    press("retry");
    expect(h.reads).toHaveLength(1);
    h.reads.shift()!.resolve({ id: "run-1", position: { nextNodeId: null }, attempt: null });
    await flush();
    expect(painted().problem).toBeNull();
  });

  it("a finished game whose hand-over was refused says so; one that was routed draws nothing", async () => {
    h.unfolded = "refused";
    const refused = open();
    h.reads.shift()!.resolve({ id: "run-1", position: { nextNodeId: null }, attempt: {} });
    await flush();
    expect(refused.painted().problem).toBe("finished");
    h.unfolded = "routed";
    const routed = open();
    h.reads.shift()!.resolve({ id: "run-1", position: { nextNodeId: null }, attempt: {} });
    await flush();
    expect(routed.view.ready?.()).toBe(false);
    expect(routed.painted().model).toBeUndefined();
  });

  it("a language switch reads the cover again", async () => {
    open();
    h.reads.shift()!.resolve({ id: "run-1", position: { nextNodeId: null }, attempt: null });
    await flush();
    h.languageListeners[0]!();
    expect(h.reads).toHaveLength(1);
  });

  it("a button press asks for its screen; with a problem showing, nothing", async () => {
    const one = open();
    h.reads.shift()!.resolve({ id: "run-1", position: { nextNodeId: null }, attempt: null });
    await flush();
    one.press("dossier");
    await flush();
    expect(h.requests).toEqual([{ key: "to-dossier", data: { runId: "run-1" } }]);
    const two = open();
    h.reads.shift()!.reject(new Error("storage"));
    await flush();
    two.press("cta");
    await flush();
    expect(h.requests).toHaveLength(1);
  });

  it("Back leaves for the Saga once; a second press while leaving does nothing", async () => {
    const { press, host } = open();
    h.reads.shift()!.resolve({ id: "run-1", position: { nextNodeId: null }, attempt: null });
    await flush();
    press("back");
    press("back");
    await flush();
    expect(h.requests).toEqual([{ key: "to-back", data: { runId: "run-1" } }]);
    expect(host.signal.aborted).toBe(true);
  });

  it("a refused hand-over gives the page back", async () => {
    h.accept = false;
    const { press, host } = open();
    h.reads.shift()!.resolve({ id: "run-1", position: { nextNodeId: null }, attempt: null });
    await flush();
    press("dossier");
    await flush();
    expect(host.leaving).toBe(false);
    press("dossier");
    await flush();
    expect(h.requests).toHaveLength(2);
  });

  it("B goes back to the Saga; Start is the big button, or Try again with a problem", async () => {
    const one = open();
    const focus = one.view.focus();
    expect(focus.primary?.()).toBe("cta");
    focus.onCancel?.();
    await flush();
    expect(h.requests.at(-1)).toEqual({ key: SCENES.campaignSaga, data: {} });
    h.reads.length = 0;
    const two = open();
    h.reads.shift()!.reject(new Error("storage"));
    await flush();
    expect(two.view.focus().primary?.()).toBe("retry");
  });

  it("the stops keep their order, and only the ones on the page", () => {
    const { view } = open();
    expect(view.arrange?.(["expert", "retry", "back", "cta"])).toEqual(["back", "cta", "expert", "retry"]);
  });

  it("a read that finishes after the page went writes nothing", async () => {
    const { visit, view, redraw } = open();
    visit.end();
    h.reads.shift()!.resolve({ id: "run-1", position: { nextNodeId: null }, attempt: null });
    await flush();
    expect(redraw).not.toHaveBeenCalled();
    expect(view.ready?.()).toBe(false);
  });
});
