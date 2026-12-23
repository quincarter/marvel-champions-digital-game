// @vitest-environment happy-dom
/**
 * The mounted Your stats route, with the scene hand-off, the flow and the reads stubbed: a page that goes in the same tick
 * as the scene hands it its visit starts nothing, one put back waits for its own hand-off, and a read or a sync chip
 * change after the page left writes nothing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  waiting: [] as ((visit: unknown) => void)[],
  /** Everything `#start` would allocate, counted. */
  allocated: 0,
  /** The flows made, with the deps each was given. */
  flows: [] as { deps: { alive(): boolean }; load: ReturnType<typeof import("vitest").vi.fn> }[],
  /** The sync chip's change callbacks. */
  chips: [] as (() => void)[],
  /** The store's `changed()` calls. */
  changes: 0,
  /** The language-change listeners the route registered. */
  languages: [] as (() => void)[],
  /** The installed packs' listeners the route registered. */
  packs: [] as (() => void)[],
}));

vi.mock("phaser", () => ({ default: { Scene: class {}, Scenes: { Events: {} } } }));
vi.mock("../../../../scenes/player-stats.js", () => ({
  playerStatsVisits: { when: () => new Promise((resolve) => h.waiting.push(resolve)) },
}));
vi.mock("../../../../services/screen-host.js", () => ({
  hostOfScene: () => {
    h.allocated++;
    return {};
  },
  visitScreenHost: () => ({ alive: () => true, stopOwn: () => undefined, runningKeys: () => [] }),
}));
vi.mock("../../../../scenes/player-stats/flow.js", async () => {
  const { vi } = await import("vitest");
  return {
    PlayerStatsFlow: class {
      deps: { alive(): boolean };
      load = vi.fn(async () => undefined);
      constructor(deps: { alive(): boolean }) {
        this.deps = deps;
        h.allocated++;
        h.flows.push(this as never);
      }
      build = () => ({ model: {}, mode: "wide" });
    },
  };
});
vi.mock("../../../../scenes/player-stats/read.js", () => ({ readPlayerStats: async () => ({}) }));
vi.mock("../../../../scenes/player-stats-looks.js", () => ({ watchStatsArt: () => [] }));
vi.mock("../../../../scenes/player-stats-art.js", () => ({ pickStatsArt: () => null }));
vi.mock("../../../../scenes/player-stats-debug.js", () => ({ installStatsDebug: () => undefined }));
vi.mock("../../../../scenes/board/input.js", () => ({ currentKeyboardHand: () => "left" }));
vi.mock("../../../../sync/sync-chip-watch.js", () => ({
  watchSyncChip: (onChange: () => void) => {
    h.chips.push(onChange);
    return { chip: () => null, syncNow: () => undefined, stop: () => undefined };
  },
}));
vi.mock("../../../../sync/sync-events.js", () => ({ onSyncApplied: () => () => undefined }));
vi.mock("../../../../language-change.js", () => ({
  onLanguageChange: (listener: () => void) => {
    h.languages.push(listener);
    return () => void h.languages.splice(h.languages.indexOf(listener), 1);
  },
}));
vi.mock("../../../../packs/pack-registry.js", async (original) => ({
  ...(await original<object>()),
  onLoadedPacksChange: (listener: () => void) => {
    h.packs.push(listener);
    return () => void h.packs.splice(h.packs.indexOf(listener), 1);
  },
}));
vi.mock("../../../../dom/control-glyphs.js", () => ({
  ControlGlyphs: class {
    snapshot = null;
    reset(): void {}
    settled(): void {}
    dispose(): void {}
  },
}));
vi.mock("../../../../dom/picture-leases.js", () => ({
  PictureLeases: class {
    watch(): void {}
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
vi.mock("../../mc-player-stats-page/mc-player-stats-page.js", () => ({}));
vi.mock("../../../../shared/stores/player-stats.store.js", () => ({
  PlayerStatsState: class {},
  PlayerStatsStore: class {
    st = {};
    revision = 0;
    changed(): void {
      h.changes++;
    }
  },
}));
vi.mock("../../../../services/hover/hover-service.js", () => ({ HOVER_LARGE_ATTRIBUTE: "data-hover-large" }));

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
  h.flows.length = 0;
  h.chips.length = 0;
  h.allocated = 0;
  h.changes = 0;
  h.languages.length = 0;
  h.packs.length = 0;
});

const { McPlayerStatsRoute } = await import("../McPlayerStatsRoute.js");

const flush = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

const scene = { cameras: { main: { on: () => undefined, off: () => undefined } } };

describe("McPlayerStatsRoute", () => {
  it("starts the screen when the scene hands the visit over, reads the saves, and marks its pictures large", async () => {
    const route = new McPlayerStatsRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    expect(h.allocated).toBeGreaterThan(0);
    expect(route.ready).toBe(true);
    expect(route.dataset.scene).toBe("PlayerStats");
    expect(route.hasAttribute("data-hover-large")).toBe(true);
    expect(h.flows[0]!.load).toHaveBeenCalledWith(true);
  });

  it("reads the saves again on a language change: the worker words its lists in the language it was asked in", async () => {
    const route = new McPlayerStatsRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    const flow = h.flows[0]!;
    expect(flow.load).toHaveBeenCalledTimes(1);
    const changesBefore = h.changes;
    expect(h.languages).toHaveLength(1);
    h.languages[0]!();
    expect(flow.load).toHaveBeenCalledTimes(2);
    expect(flow.load).toHaveBeenLastCalledWith();
    // The page redraws its own words at once, before the read answers.
    expect(h.changes).toBeGreaterThan(changesBefore);
    route.remove();
    await flush();
    expect(h.languages, "the listener goes with the visit").toHaveLength(0);
  });

  it("reads the decks again when installed packs load after the page: their precons have a Showcase too", async () => {
    const route = new McPlayerStatsRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    // The route's own is the last: modules the page imports listen too.
    h.packs.at(-1)!();
    expect(h.flows[0]!.load).toHaveBeenCalledTimes(2);
  });

  it("allocates nothing when the page goes in the same tick as its hand-off", async () => {
    const route = new McPlayerStatsRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    route.remove();
    await flush();
    expect(h.allocated).toBe(0);
    expect(route.ready).toBe(false);
  });

  it("drops the old visit's hand-off when the page is put back in the same tick, and starts on its own", async () => {
    const route = new McPlayerStatsRoute();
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

  it("after the page left, a read is told the visit is over and a sync chip change draws nothing", async () => {
    const route = new McPlayerStatsRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    const flow = h.flows[0]!;
    expect(flow.deps.alive()).toBe(true);
    h.changes = 0;
    route.remove();
    expect(flow.deps.alive()).toBe(false);
    h.chips[0]!();
    await flush();
    expect(h.changes).toBe(0);
  });
});
