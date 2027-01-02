// @vitest-environment happy-dom
/**
 * The mounted Past games route, with the scene hand-off, the flow and the reads stubbed: a page that goes in the same tick
 * as the scene hands it its visit starts nothing, one put back waits for its own hand-off, and a read of the saves
 * finishing after the page left writes nothing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  waiting: [] as ((visit: unknown) => void)[],
  /** Everything `#start` would allocate, counted. */
  allocated: 0,
  /** The pending save reads each start asks for. */
  saves: [] as ((saves: unknown[]) => void)[],
  /** The flow's `loaded()` calls. */
  loaded: 0,
  /** The flow's `refreshNames()` calls, and who hears the packs change. */
  renamed: 0,
  languages: new Set<() => void>(),
  packs: new Set<() => void>(),
  /** Who hears the stats backfill. */
  backfill: new Set<(progress: { running: boolean; written: number }) => void>(),
}));

vi.mock("phaser", () => ({ default: { Scene: class {}, Scenes: { Events: {} } } }));
vi.mock("../../../../scenes/past-games.js", () => ({
  pastGamesVisits: { when: () => new Promise((resolve) => h.waiting.push(resolve)) },
}));
vi.mock("../../../../services/screen-host.js", () => ({
  hostOfScene: () => {
    h.allocated++;
    return {};
  },
  visitScreenHost: () => ({ alive: () => true }),
}));
vi.mock("../../../../scenes/past-games/flow.js", () => ({
  PastGamesFlow: class {
    constructor() {
      h.allocated++;
    }
    build = () => ({ model: {}, rows: [], popup: false });
    loaded(): void {
      h.loaded++;
    }
    refreshNames(): void {
      h.renamed++;
    }
  },
}));
vi.mock("../../../../dom/control-glyphs.js", () => ({
  ControlGlyphs: class {
    reset(): void {}
    settled(): void {}
    dispose(): void {}
  },
}));
vi.mock("../../../../dom/picture-leases.js", () => ({
  PictureLeases: class {
    end(): void {}
    dispose(): void {}
  },
}));
vi.mock("../../../../ui/page-fade.js", () => ({
  PageFade: class {
    in(): void {}
    out(): void {}
    destroy(): void {}
  },
}));
vi.mock("../../mc-past-games-page/mc-past-games-page.js", () => ({}));
vi.mock("../../../../shared/stores/past-games.store.js", () => ({
  PastGamesState: class {
    rows = [];
    popupOpen = false;
  },
  PastGamesStore: class {
    st = { rows: [], popupOpen: false, leaving: false, resizeStopped: false };
    revision = 0;
    changed(): void {}
  },
}));
vi.mock("../../../../session.js", () => ({
  appSession: () => ({ store: { listSaves: () => new Promise((resolve) => h.saves.push(resolve)) } }),
}));
vi.mock("../../../../progression/stats-backfill.js", () => ({
  onBackfillProgress: (listener: (progress: { running: boolean; written: number }) => void) => {
    h.backfill.add(listener);
    return () => h.backfill.delete(listener);
  },
}));
vi.mock("../../../../packs/pack-registry.js", () => ({
  onLoadedPacksChange: (listener: () => void) => {
    h.packs.add(listener);
    return () => h.packs.delete(listener);
  },
}));
vi.mock("../../../../art/pack-art.js", () => ({ refreshPackArt: () => undefined }));
vi.mock("../../../../language-change.js", () => ({
  onLanguageChange: (listener: () => void) => {
    h.languages.add(listener);
    return () => h.languages.delete(listener);
  },
  onArtChange: () => () => undefined,
}));
vi.mock("../../../../platform/input-device.js", () => ({ inputDevice: () => ({ mode: "pointer" }) }));
vi.mock("../../../../services/hover/hover-service.js", () => ({
  HOVER_LARGE_ATTRIBUTE: "data-hover-large",
  setHoverSource: () => () => undefined,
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
  h.saves.length = 0;
  h.allocated = 0;
  h.loaded = 0;
  h.renamed = 0;
  h.packs.clear();
  h.languages.clear();
});

const { McPastGamesRoute } = await import("../McPastGamesRoute.js");

const flush = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

const scene = { cameras: { main: { on: () => undefined, off: () => undefined } } };

describe("McPastGamesRoute", () => {
  it("starts the screen when the scene hands the visit over, and marks its pictures as showing the card large", async () => {
    const route = new McPastGamesRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    expect(h.allocated).toBeGreaterThan(0);
    expect(route.ready).toBe(true);
    expect(route.dataset.scene).toBe("PastGames");
    expect(route.hasAttribute("data-hover-large")).toBe(true);
  });

  it("allocates nothing when the page goes in the same tick as its hand-off", async () => {
    const route = new McPastGamesRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    route.remove();
    await flush();
    expect(h.allocated).toBe(0);
    expect(route.ready).toBe(false);
  });

  it("drops the old visit's hand-off when the page is put back in the same tick, and starts on its own", async () => {
    const route = new McPastGamesRoute();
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
    expect(route.ready).toBe(true);
  });

  it("a read of the saves finishes after the page left and writes nothing", async () => {
    const route = new McPastGamesRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    route.remove();
    h.saves.shift()!([]);
    await flush();
    expect(h.loaded).toBe(0);
  });

  it("reads the saves again when the stats backfill ends having filled some in, until the page leaves", async () => {
    const route = new McPastGamesRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    const tell = (running: boolean, written: number): void =>
      [...h.backfill].forEach((listener) => listener({ running, written }));
    expect(h.saves).toHaveLength(1);
    tell(true, 1);
    tell(false, 0);
    expect(h.saves).toHaveLength(1);
    tell(false, 1);
    expect(h.saves).toHaveLength(2);
    route.remove();
    tell(false, 1);
    expect(h.saves).toHaveLength(2);
  });

  it("reads moved games' deck names again on a pack change or a sync, until the page leaves", async () => {
    const { emitSyncApplied } = await import("../../../../sync/sync-events.js");
    const route = new McPastGamesRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    h.packs.forEach((listener) => listener());
    emitSyncApplied();
    expect(h.renamed).toBe(2);
    route.remove();
    emitSyncApplied();
    expect(h.renamed).toBe(2);
    expect(h.packs.size).toBe(0);
  });

  it("reads those names again on a language change, once its card tables are in", async () => {
    const route = new McPastGamesRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    expect(h.renamed).toBe(0);
    h.languages.forEach((listener) => listener());
    expect(h.renamed).toBe(0);
    await vi.waitFor(() => expect(h.renamed).toBe(1));
  });

  it("a read of the saves finishing while the page is up draws them", async () => {
    const route = new McPastGamesRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    h.saves.shift()!([]);
    await flush();
    expect(h.loaded).toBe(1);
  });
});
