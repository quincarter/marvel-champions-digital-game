// @vitest-environment happy-dom
/**
 * The mounted Set up the table route, with its flow, loads and page stubbed: a page that goes before its scene comes up never
 * starts, the saved decks arriving after the player left are not written, and coming back is a fresh visit with its own
 * state and worker.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TableFlowDeps } from "../../../../scenes/table-setup/flow.js";

const h = vi.hoisted(() => ({
  waiting: [] as { resolve: (visit: unknown) => void; signal?: AbortSignal | undefined }[],
  lists: [] as ((decks: unknown[]) => void)[],
  flows: [] as TableFlowDeps[],
  statuses: [] as { destroyed: boolean }[],
}));

vi.mock("../../../../scenes/table-setup.js", () => ({
  tableSetupVisits: { when: (signal?: AbortSignal) => new Promise((resolve) => h.waiting.push({ resolve, signal })) },
}));
vi.mock("../../../../scenes/table-setup/flow.js", () => ({
  TableSetupFlow: class {
    constructor(deps: TableFlowDeps) {
      h.flows.push(deps);
    }
    input(): unknown {
      return null;
    }
    modeOf(): string {
      return "wide";
    }
  },
}));
vi.mock("../../../../view/seatable-statuses.js", () => ({
  SeatableStatuses: class {
    readonly entry = { destroyed: false };
    constructor() {
      h.statuses.push(this.entry);
    }
    destroy(): void {
      this.entry.destroyed = true;
    }
  },
}));
vi.mock("../../../../scenes/table-setup/text/lt.js", () => ({ loadSetupNames: () => new Promise(() => undefined) }));
vi.mock("../../../../scenes/table-setup/dev-hook.js", () => ({
  installDevHook: () => undefined,
  clearDevHook: () => undefined,
}));
vi.mock("../../../../dom/control-glyphs.js", () => ({
  ControlGlyphs: class {
    dispose(): void {}
  },
}));
vi.mock("../../../../session.js", () => ({
  appSession: () => ({ settings: { cardHoverScale: "off" } }),
  deckStorage: () => ({ list: () => new Promise((resolve) => h.lists.push(resolve)) }),
}));
vi.mock("../../../../packs/pack-registry.js", () => ({ onLoadedPacksChange: () => () => undefined }));
vi.mock("../../../../ui/page-fade.js", () => ({
  PageFade: class {
    in(): void {}
    out(): void {}
    destroy(): void {}
  },
}));
vi.mock("../../mc-table-setup-page/mc-table-setup-page.js", () => ({}));

const { McTableSetupRoute } = await import("../McTableSetupRoute.js");

const fakeScene = () => ({
  cameras: { main: { on: vi.fn(), off: vi.fn() } },
  events: { once: vi.fn(), off: vi.fn() },
  game: { events: { on: vi.fn(), off: vi.fn() } },
  scene: {
    key: "Setup",
    isActive: () => true,
    bringToTop: vi.fn(),
    manager: { getScenes: () => [], getScene: () => null },
  },
  sys: { isActive: () => true },
});
const data = { draft: { seed: 1, seats: [] } };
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
  h.lists.length = 0;
  h.flows.length = 0;
  h.statuses.length = 0;
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

describe("the Set up the table route's visit", () => {
  it("a page that leaves before its scene comes up never starts", async () => {
    const page = new McTableSetupRoute();
    document.body.append(page);
    page.remove();
    h.waiting[0]!.resolve({ scene: fakeScene(), data });
    await settle();
    expect(h.flows).toHaveLength(0);
  });

  it("the saved decks arriving after the player left are not written; coming back is a fresh visit", async () => {
    const first = new McTableSetupRoute();
    document.body.append(first);
    h.waiting[0]!.resolve({ scene: fakeScene(), data });
    await settle();
    const store = h.flows[0]!.store;
    first.remove();
    expect(h.statuses[0]!.destroyed).toBe(true);
    h.lists[0]!([{ id: "late" }]);
    await settle();
    expect(store.st.saved).toEqual([]);
    expect(h.flows[0]!.host.alive()).toBe(false);
    const second = new McTableSetupRoute();
    document.body.append(second);
    h.waiting[1]!.resolve({ scene: fakeScene(), data });
    await settle();
    expect(h.flows[1]!.store).not.toBe(store);
    h.lists[1]!([{ id: "mine" }]);
    await settle();
    expect(h.flows[1]!.store.st.saved).toEqual([{ id: "mine" }]);
  });

  it("starts nothing when the page goes in the same tick as its hand-off", async () => {
    const route = new McTableSetupRoute();
    document.body.append(route);
    h.waiting[0]!.resolve({ scene: fakeScene(), data });
    route.remove();
    await settle();
    expect(h.flows).toHaveLength(0);
    expect(route.ready).toBe(false);
  });

  it("drops the old visit's hand-off when the page is put back in the same tick, and waits for its own", async () => {
    const route = new McTableSetupRoute();
    document.body.append(route);
    h.waiting[0]!.resolve({ scene: fakeScene(), data });
    route.remove();
    document.body.append(route);
    await settle();
    expect(h.flows).toHaveLength(0);
    expect(h.waiting).toHaveLength(2);
    h.waiting[1]!.resolve({ scene: fakeScene(), data });
    await settle();
    expect(h.flows).toHaveLength(1);
    expect(route.ready).toBe(true);
  });
});
