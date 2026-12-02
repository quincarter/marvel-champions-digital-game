// @vitest-environment happy-dom
/**
 * The mounted Choose a scenario route, with its flow, loads and page stubbed: a page that goes before its scene comes up never
 * starts, a load finishing after the player left touches nothing, and coming back starts a fresh visit with its own state.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ScenarioFlowDeps } from "../../../../scenes/scenario-select/flow.js";

const h = vi.hoisted(() => ({
  waiting: [] as { resolve: (visit: unknown) => void; signal?: AbortSignal | undefined }[],
  saves: [] as ((saves: unknown[]) => void)[],
  flows: [] as { deps: ScenarioFlowDeps; destroyed: boolean }[],
}));

vi.mock("../../../../scenes/scenario-select.js", () => ({
  scenarioSelectVisits: {
    when: (signal?: AbortSignal) => new Promise((resolve) => h.waiting.push({ resolve, signal })),
  },
}));
vi.mock("../../../../scenes/scenario-select/flow.js", () => ({
  ScenarioSelectFlow: class {
    readonly search = { setDocuments: () => undefined };
    readonly tiles = { debug: new Map() };
    readonly entry: { deps: ScenarioFlowDeps; destroyed: boolean };
    constructor(deps: ScenarioFlowDeps) {
      this.entry = { deps, destroyed: false };
      h.flows.push(this.entry);
    }
    model(): unknown {
      return null;
    }
    requestSearch(): void {}
    destroy(): void {
      this.entry.destroyed = true;
    }
  },
}));
vi.mock("../../../../scenes/scenario-select/hints.js", () => ({ ScenarioHints: class {} }));
vi.mock("../../../../scenes/scenario-select/debug-hook.js", () => ({ installDebugHook: () => undefined }));
vi.mock("../../../../scenes/pad-filters.js", () => ({ PadFilters: class {} }));
vi.mock("../../../../session.js", () => ({
  appSession: () => ({ settings: {}, store: { listSaves: () => new Promise((resolve) => h.saves.push(resolve)) } }),
}));
vi.mock("../../../../progression/progression.js", () => ({ refreshUnlocks: () => new Promise(() => undefined) }));
vi.mock("../../../../packs/pack-registry.js", () => ({ onLoadedPacksChange: () => () => undefined }));
vi.mock("../../../../ui/page-fade.js", () => ({
  PageFade: class {
    in(): void {}
    out(): void {}
    destroy(): void {}
  },
}));
vi.mock("../../mc-scenario-select-page/mc-scenario-select-page.js", () => ({}));

const { McScenarioSelectRoute } = await import("../McScenarioSelectRoute.js");

function fakeScene() {
  const on = vi.fn();
  return {
    cameras: { main: { on, off: vi.fn() } },
    events: { once: vi.fn(), off: vi.fn() },
    game: { events: { on: vi.fn(), off: vi.fn() } },
    scene: { key: "ScenarioSelect", isActive: () => true, manager: { getScenes: () => [], getScene: () => null } },
    sys: { isActive: () => true },
  };
}

const draft = { scenarioId: "rhino", scenarioFilter: { text: "" } };
const settle = async (): Promise<void> => {
  for (let i = 0; i < 4; i++) await Promise.resolve();
};

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe(): void {}
      disconnect(): void {}
    },
  );
});
afterEach(() => {
  h.waiting.length = 0;
  h.saves.length = 0;
  h.flows.length = 0;
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

describe("the Choose a scenario route's visit", () => {
  it("a page that leaves before its scene comes up stops waiting and never starts", async () => {
    const page = new McScenarioSelectRoute();
    document.body.append(page);
    expect(h.waiting).toHaveLength(1);
    page.remove();
    expect(h.waiting[0]!.signal?.aborted).toBe(true);
    h.waiting[0]!.resolve({ scene: fakeScene(), data: { draft } });
    await settle();
    expect(h.flows).toHaveLength(0);
  });

  it("the saves read finishing after the player left changes nothing, and coming back starts a fresh state", async () => {
    const first = new McScenarioSelectRoute();
    document.body.append(first);
    h.waiting[0]!.resolve({ scene: fakeScene(), data: { draft } });
    await settle();
    expect(h.flows).toHaveLength(1);
    const store = h.flows[0]!.deps.store;
    first.remove();
    expect(h.flows[0]!.destroyed).toBe(true);
    // The history arrives after the page went: the visit has ended, so it is not written.
    h.saves[0]!([{ status: "won" }]);
    await settle();
    expect(store.st.history.size).toBe(0);
    // A leave or a launch asked for by a late continuation goes nowhere.
    expect(h.flows[0]!.deps.host.alive()).toBe(false);
    const second = new McScenarioSelectRoute();
    document.body.append(second);
    h.waiting[1]!.resolve({ scene: fakeScene(), data: { draft } });
    await settle();
    expect(h.flows).toHaveLength(2);
    expect(h.flows[1]!.deps.store).not.toBe(store);
    expect(h.flows[1]!.deps.host.alive()).toBe(true);
  });

  it("starts nothing when the page goes in the same tick as its hand-off", async () => {
    const route = new McScenarioSelectRoute();
    document.body.append(route);
    h.waiting[0]!.resolve({ scene: fakeScene(), data: { draft } });
    route.remove();
    await settle();
    expect(h.flows).toHaveLength(0);
    expect(route.ready).toBe(false);
  });

  it("drops the old visit's hand-off when the page is put back in the same tick, and waits for its own", async () => {
    const route = new McScenarioSelectRoute();
    document.body.append(route);
    h.waiting[0]!.resolve({ scene: fakeScene(), data: { draft } });
    route.remove();
    document.body.append(route);
    await settle();
    expect(h.flows).toHaveLength(0);
    expect(h.waiting).toHaveLength(2);
    h.waiting[1]!.resolve({ scene: fakeScene(), data: { draft } });
    await settle();
    expect(h.flows).toHaveLength(1);
    expect(route.ready).toBe(true);
  });
});
