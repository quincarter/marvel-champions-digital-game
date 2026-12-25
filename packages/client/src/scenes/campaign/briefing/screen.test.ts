// @vitest-environment happy-dom
/**
 * The Briefing screen of one visit: the load and its failure, Back (once, and given back when refused), Inspect and its
 * overlay, the watch toggle and the seat picker, the focus rules (B, the primary button, the busy block, the arrange order),
 * and a load that finishes after the page went writes nothing. The flows themselves are tested in `flow.test.ts`.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  loads: [] as { resolve: (record: unknown) => void; reject: (error: unknown) => void }[],
  requests: [] as { key: string; data: unknown }[],
  accept: true,
}));

vi.mock("../../../platform/campaign-seat-mine.js", () => ({ campaignSeatsHeldHere: () => () => true }));
vi.mock("../../../session.js", () => ({
  campaignService: () => ({
    load: () => new Promise((resolve, reject) => h.loads.push({ resolve, reject })),
    discardStaleAttempt: async () => null,
    definitionFor: () => ({}),
    launchConfig: () => ({ scenarioId: "rhino" }),
  }),
  appSession: () => ({ store: { listSaves: async () => [] }, music: null, settings: { reducedMotion: false } }),
}));
vi.mock("../../../campaign/unfolded-game.js", () => ({ gameInProgressOf: () => null }));
vi.mock("../unfolded-game-route.js", () => ({ routeUnfoldedGame: async () => ({ kind: "none" }) }));
vi.mock("../../../platform/live-watch.js", () => ({ liveWatchDefault: () => false }));
vi.mock("../../../views/briefing/mc-briefing-page/mc-briefing-page.js", () => ({}));
vi.mock("@mc/ui", () => ({}));
vi.mock("./page-model.js", () => ({ pageModelOf: (input: unknown) => input }));
vi.mock("../../../ui/transitions.js", () => ({
  requestScreenAsync: async (_scene: unknown, key: string, data: unknown) => {
    h.requests.push({ key, data });
    return h.accept;
  },
}));

const { BRIEFING_EVENT } = await import("../../../components/briefing/briefing.types.js");
const { RouteVisit } = await import("../../../router/route-visit.js");
const { RoutedCampaignHost } = await import("../../../views/campaign/mc-campaign-route/campaign-route-host.js");
const { campaignFrameOf } = await import("../../../view/campaign-frame.js");
const { SCENES } = await import("../../keys.js");
const { startBriefingScreen } = await import("./screen.js");

afterEach(() => {
  h.loads.length = 0;
  h.requests.length = 0;
  h.accept = true;
});

const flush = async (): Promise<void> => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};

interface Painted {
  state: { loadError: string | null; seatPicker: boolean; watchable: boolean; record: unknown };
}

function open(stops: string[] = []) {
  const visit = new RouteVisit();
  const page = document.createElement("div") as unknown as HTMLElementTagNameMap["mc-briefing-page"];
  const taken: string[] = [];
  (page as unknown as { takeFromInspect: (id: string) => void }).takeFromInspect = (id) => void taken.push(id);
  const redraw = vi.fn();
  const host = new RoutedCampaignHost<"mc-briefing-page">({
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
  const listeners = new Map<string, (...args: never[]) => void>();
  const scene = {
    sys: { isActive: () => true },
    game: {
      events: {
        on: (name: string, fn: (...args: never[]) => void) => void listeners.set(name, fn),
        off: (name: string) => void listeners.delete(name),
      },
    },
  };
  const launched: { key: string; data: unknown }[] = [];
  const stopped: string[] = [];
  let inspectUp = false;
  const view = startBriefingScreen({
    scene: scene as never,
    data: { runId: "run-1" },
    host,
    screen: {
      launch: (key: string, data: unknown) => void launched.push({ key, data }),
      stopOwn: (key: string) => void stopped.push(key),
      isActive: (key: string) => inspectUp && key === SCENES.inspect,
    } as never,
    hints: { glyph: () => null } as never,
  });
  const painted = (): Painted => {
    view.paint(page, {} as never, campaignFrameOf({ width: 1440, height: 900 }));
    return page.model as unknown as Painted;
  };
  const press = (detail: object): void => void page.dispatchEvent(new CustomEvent(BRIEFING_EVENT, { detail }));
  return {
    visit,
    host,
    view,
    painted,
    press,
    redraw,
    launched,
    stopped,
    taken,
    listeners,
    setInspect: (up: boolean) => void (inspectUp = up),
  };
}

describe("the Briefing screen", () => {
  it("is not ready until the run loaded or failed to", async () => {
    const { view } = open();
    expect(view.ready?.()).toBe(false);
    h.loads.shift()!.reject(new Error("storage unavailable"));
    await flush();
    expect(view.ready?.()).toBe(true);
  });

  it("a failed load shows its error on the page, and Try again loads again", async () => {
    const { painted, press, redraw } = open();
    h.loads.shift()!.reject(new Error("storage unavailable"));
    await flush();
    expect(redraw).toHaveBeenCalled();
    expect(painted().state.loadError).toContain("storage unavailable");
    press({ type: "retry" });
    await flush();
    expect(h.loads).toHaveLength(1);
  });

  it("Back leaves for the Run once; a second press while leaving does nothing", async () => {
    const { press, host } = open();
    press({ type: "back" });
    press({ type: "back" });
    await flush();
    expect(h.requests).toEqual([{ key: SCENES.campaignRun, data: { runId: "run-1" } }]);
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

  it("Inspect launches the sheet for the card, with the choice it was asked from", () => {
    const { press, launched } = open();
    press({ type: "inspect", cardId: "01001a", choice: { optionId: "o", label: "Take" } });
    expect(launched).toEqual([
      {
        key: SCENES.inspect,
        data: { card: { cardId: "01001a", face: { kind: "front" } }, choice: { optionId: "o", label: "Take" } },
      },
    ]);
  });

  it("a card taken in Inspect reaches the page while the visit is open, and the overlay goes with the visit", () => {
    const { listeners, taken, visit, stopped } = open();
    listeners.get("mc-choice-toggle")?.("opt-1" as never);
    expect(taken).toEqual(["opt-1"]);
    visit.end();
    expect(stopped).toEqual([SCENES.missionGuide, SCENES.inspect]);
    expect(listeners.has("mc-choice-toggle")).toBe(false);
  });

  it("the watch toggle flips and draws; the seat picker closes on its own press", () => {
    const { press, painted, redraw } = open();
    press({ type: "watch" });
    expect(redraw).toHaveBeenCalled();
    expect(painted().state.watchable).toBe(true);
    press({ type: "close-seat-picker" });
    expect(painted().state.seatPicker).toBe(false);
  });

  it("B leaves, the primary button is the forward stop, and Inspect blocks the pad", async () => {
    const { view, setInspect } = open(["edit-decks", "open"]);
    const focus = view.focus();
    expect(focus.primary?.()).toBe("open");
    expect(focus.blocked?.()).toBe(false);
    setInspect(true);
    expect(focus.blocked?.()).toBe(true);
    focus.onCancel?.();
    await flush();
    expect(h.requests.at(-1)?.key).toBe(SCENES.campaignRun);
  });

  it("the watch stop comes after the others, and the seat picker leaves only its own stops, with no hover", () => {
    const { view, press, painted } = open();
    expect(view.arrange?.(["watch", "open", "edit-decks"])).toEqual(["open", "edit-decks", "watch"]);
    expect(view.hoverBlocked?.()).toBe(false);
    painted().state.seatPicker = true;
    expect(view.hoverBlocked?.()).toBe(true);
    expect(view.arrange?.(["open", "pick-1", "pick-2", "watch"])).toEqual(["pick-1", "pick-2"]);
    expect(view.focus().primary?.()).toBeNull();
    // B closes the chooser first, and leaves only on the next press.
    view.focus().onCancel?.();
    expect(view.hoverBlocked?.()).toBe(false);
    expect(h.requests).toHaveLength(0);
    press({ type: "watch" });
    expect(view.renderedEvent).toBe("mc-briefing-rendered");
  });

  it("a read that finishes after the page went writes nothing", async () => {
    const { visit, painted, redraw } = open();
    visit.end();
    h.loads.shift()!.resolve(null);
    await flush();
    expect(redraw).not.toHaveBeenCalled();
    expect(painted().state.record).toBeNull();
  });
});
