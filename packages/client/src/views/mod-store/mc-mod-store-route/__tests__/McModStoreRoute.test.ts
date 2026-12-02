// @vitest-environment happy-dom
/**
 * The mounted Mod Store route, with the scene hand-off, the flow and the reads stubbed: a page that goes in the same tick as
 * the scene hands it its visit starts nothing, one put back waits for its own hand-off, a load finishing after the page left
 * reveals nothing, and what the visit listened to and was handed is given back when it ends.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => {
  /** The pack, art and preview listeners the visit holds right now. */
  const listeners = new Set<() => void>();
  return {
    waiting: [] as ((visit: unknown) => void)[],
    /** Everything `#start` would allocate, counted. */
    allocated: 0,
    /** The controller's hooks given up (the visit's teardown), and redraws asked of the flow. */
    detached: 0,
    redraws: 0,
    listeners,
    /** A listener the visit takes, and the way it stops. */
    track: (): (() => void) => {
      const off = (): void => void listeners.delete(off);
      listeners.add(off);
      return off;
    },
    /** The pending catalog load each start asks for. */
    loads: [] as (() => void)[],
    faded: 0,
    disposedLeases: 0,
  };
});

vi.mock("phaser", () => ({ default: { Scene: class {}, Scenes: { Events: {} } } }));
vi.mock("../../../../scenes/mod-store.js", () => ({
  modStoreVisits: { when: () => new Promise((resolve) => h.waiting.push(resolve)) },
}));
vi.mock("../../../../services/screen-host.js", () => ({
  hostOfScene: () => {
    h.allocated++;
    return {};
  },
  visitScreenHost: () => ({ alive: () => true }),
}));
vi.mock("../../../../scenes/mod-store/flow.js", () => ({
  ModStoreFlow: class {
    constructor() {
      h.allocated++;
    }
    start = () => () => void h.detached++;
    load = () => new Promise<void>((resolve) => h.loads.push(resolve));
    noticePortraits = () => null;
    openFirstNotice = () => undefined;
    redrawSoon = () => void h.redraws++;
    build = () => ({ model: {}, detail: null, size: "wide" });
  },
}));
vi.mock("../../../../scenes/mod-store/pictures.js", () => ({
  StorePictures: class {
    leases = {
      begin: () => undefined,
      end: () => undefined,
      dispose: () => void h.disposedLeases++,
    };
  },
}));
vi.mock("../../../../dom/control-glyphs.js", () => ({
  ControlGlyphs: class {
    reset(): void {}
    settled(): void {}
    dispose(): void {}
  },
}));
vi.mock("../../../../ui/page-fade.js", () => ({
  PageFade: class {
    in(): void {
      h.faded++;
    }
    out(): void {}
    destroy(): void {}
  },
}));
vi.mock("../../mc-mod-store-page/mc-mod-store-page.js", () => ({}));
vi.mock("../../../../shared/stores/mod-store.store.js", () => ({
  ModStoreStore: class {
    st = { notice: null, detail: null };
    revision = 0;
    changed(): void {}
  },
}));
// Only the listeners the visit takes are replaced: the rest of each module is what other modules in the graph read.
vi.mock("../../../../packs/active-packs.js", async (original) => ({
  ...(await original<Record<string, unknown>>()),
  onActivePackStatuses: () => h.track(),
}));
vi.mock("../../../../packs/preview-client.js", async (original) => ({
  ...(await original<Record<string, unknown>>()),
  onPreviewArrived: () => h.track(),
}));
vi.mock("../../../../art/preview-art.js", async (original) => ({
  ...(await original<Record<string, unknown>>()),
  onPreviewArtArrived: () => h.track(),
}));
vi.mock("../../../../language-change.js", async (original) => ({
  ...(await original<Record<string, unknown>>()),
  onArtChange: () => h.track(),
}));
vi.mock("../../../../art/pack-art.js", async (original) => ({
  ...(await original<Record<string, unknown>>()),
  refreshPackArt: () => undefined,
}));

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
  vi.unstubAllGlobals();
  document.body.replaceChildren();
  h.waiting.length = 0;
  h.loads.length = 0;
  h.listeners.clear();
  h.allocated = 0;
  h.detached = 0;
  h.redraws = 0;
  h.faded = 0;
  h.disposedLeases = 0;
});

const { McModStoreRoute } = await import("../McModStoreRoute.js");

const flush = async (): Promise<void> => {
  for (let i = 0; i < 12; i++) await Promise.resolve();
};

const scene = { cameras: { main: { on: () => undefined, off: () => undefined } } };

describe("McModStoreRoute", () => {
  it("starts the screen when the scene hands the visit over, and shows it once the catalog is in", async () => {
    const route = new McModStoreRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    expect(h.allocated).toBeGreaterThan(0);
    // Held on the void while the catalog loads.
    expect(route.ready).toBe(false);
    h.loads.shift()!();
    await flush();
    expect(route.ready).toBe(true);
    expect(h.faded).toBe(1);
  });

  it("allocates nothing when the page goes in the same tick as its hand-off", async () => {
    const route = new McModStoreRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    route.remove();
    await flush();
    expect(h.allocated).toBe(0);
    expect(route.ready).toBe(false);
  });

  it("drops the old visit's hand-off when the page is put back in the same tick, and starts on its own", async () => {
    const route = new McModStoreRoute();
    document.body.append(route);
    const first = h.waiting.shift()!;
    first({ scene, data: {} });
    route.remove();
    document.body.append(route);
    await flush();
    expect(h.allocated).toBe(0);
    expect(h.waiting).toHaveLength(1);
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    expect(h.allocated).toBeGreaterThan(0);
    h.loads.shift()!();
    await flush();
    expect(route.ready).toBe(true);
  });

  it("a catalog load that finishes after the page left reveals nothing", async () => {
    const route = new McModStoreRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    route.remove();
    h.loads.shift()!();
    await flush();
    expect(route.ready).toBe(false);
    expect(h.faded).toBe(0);
  });

  it("gives back the controller's hooks, its listeners and its picture leases when the page leaves", async () => {
    const route = new McModStoreRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    expect(h.listeners.size).toBe(4);
    expect(h.detached).toBe(0);
    route.remove();
    expect(h.detached).toBe(1);
    expect(h.listeners.size).toBe(0);
    expect(h.disposedLeases).toBe(1);
  });
});
