// @vitest-environment happy-dom
/**
 * The mounted Take your seats route, with its screen, loads and page stubbed: a page that goes before its scene comes up
 * never starts, the saved decks and the worker's verdicts arriving after the player left touch nothing, and coming back
 * starts a fresh visit with its own state and its own worker.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SeatsScreenDeps } from "../../../../scenes/seats/seats-screen.js";

const h = vi.hoisted(() => ({
  waiting: [] as { resolve: (visit: unknown) => void; signal?: AbortSignal | undefined }[],
  lists: [] as ((decks: unknown[]) => void)[],
  screens: [] as { deps: SeatsScreenDeps; loaded: unknown[] | null; destroyed: boolean }[],
  statuses: [] as { changed: () => void; destroyed: boolean }[],
}));

vi.mock("../../../../scenes/seats.js", () => ({
  seatsVisits: { when: (signal?: AbortSignal) => new Promise((resolve) => h.waiting.push({ resolve, signal })) },
}));
vi.mock("../../../../scenes/seats/seats-screen.js", () => ({
  SeatsScreen: class {
    readonly entry: { deps: SeatsScreenDeps; loaded: unknown[] | null; destroyed: boolean };
    readonly actions = {};
    constructor(deps: SeatsScreenDeps) {
      this.entry = { deps, loaded: null, destroyed: false };
      h.screens.push(this.entry);
    }
    fullModel(): unknown {
      return null;
    }
    decksLoaded(decks: unknown[]): void {
      this.entry.loaded = decks;
    }
    destroy(): void {
      this.entry.destroyed = true;
    }
  },
}));
vi.mock("../../../../scenes/seats/seats-search.js", () => ({
  SeatsSearch: class {
    destroy(): void {}
  },
}));
vi.mock("../../../../view/seatable-statuses.js", () => ({
  SeatableStatuses: class {
    readonly entry: { changed: () => void; destroyed: boolean };
    constructor(_alive: () => boolean, changed: () => void) {
      this.entry = { changed, destroyed: false };
      h.statuses.push(this.entry);
    }
    destroy(): void {
      this.entry.destroyed = true;
    }
  },
}));
vi.mock("../../../../scenes/seats/seats-debug.js", () => ({ installSeatsDebug: () => undefined }));
vi.mock("../../../../dom/control-glyphs.js", () => ({
  ControlGlyphs: class {
    dispose(): void {}
  },
}));
vi.mock("../../../../session.js", () => ({
  deckStorage: () => ({ list: () => new Promise((resolve) => h.lists.push(resolve)) }),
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
vi.mock("../../mc-seats-page/mc-seats-page.js", () => ({}));

const { McSeatsRoute } = await import("../McSeatsRoute.js");

const fakeScene = () => ({
  cameras: { main: { on: vi.fn(), off: vi.fn() } },
  events: { once: vi.fn(), off: vi.fn() },
  game: { events: { on: vi.fn(), off: vi.fn() } },
  scene: { key: "Seats", isActive: () => true, manager: { getScenes: () => [], getScene: () => null } },
  sys: { isActive: () => true },
});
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
  h.screens.length = 0;
  h.statuses.length = 0;
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

describe("the Take your seats route's visit", () => {
  it("a page that leaves before its scene comes up never starts", async () => {
    const page = new McSeatsRoute();
    document.body.append(page);
    page.remove();
    expect(h.waiting[0]!.signal?.aborted).toBe(true);
    h.waiting[0]!.resolve({ scene: fakeScene(), data: { draft: { seats: [] } } });
    await settle();
    expect(h.screens).toHaveLength(0);
  });

  it("the decks and verdicts arriving after the player left touch nothing; coming back is a fresh visit", async () => {
    const first = new McSeatsRoute();
    document.body.append(first);
    h.waiting[0]!.resolve({ scene: fakeScene(), data: { draft: { seats: [] } } });
    await settle();
    expect(h.screens).toHaveLength(1);
    first.remove();
    expect(h.screens[0]!.destroyed).toBe(true);
    expect(h.statuses[0]!.destroyed).toBe(true);
    h.lists[0]!([{ id: "late" }]);
    await settle();
    expect(h.screens[0]!.loaded).toBeNull();
    expect(h.screens[0]!.deps.host.alive()).toBe(false);
    const second = new McSeatsRoute();
    document.body.append(second);
    h.waiting[1]!.resolve({ scene: fakeScene(), data: { draft: { seats: [] } } });
    await settle();
    expect(h.screens).toHaveLength(2);
    expect(h.screens[1]!.deps.store).not.toBe(h.screens[0]!.deps.store);
    h.lists[1]!([{ id: "mine" }]);
    await settle();
    expect(h.screens[1]!.loaded).toEqual([{ id: "mine" }]);
  });

  it("starts nothing when the page goes in the same tick as its hand-off", async () => {
    const route = new McSeatsRoute();
    document.body.append(route);
    h.waiting[0]!.resolve({ scene: fakeScene(), data: { draft: { seats: [] } } });
    route.remove();
    await settle();
    expect(h.screens).toHaveLength(0);
    expect(route.ready).toBe(false);
  });

  it("drops the old visit's hand-off when the page is put back in the same tick, and waits for its own", async () => {
    const route = new McSeatsRoute();
    document.body.append(route);
    h.waiting[0]!.resolve({ scene: fakeScene(), data: { draft: { seats: [] } } });
    route.remove();
    document.body.append(route);
    await settle();
    expect(h.screens).toHaveLength(0);
    expect(h.waiting).toHaveLength(2);
    h.waiting[1]!.resolve({ scene: fakeScene(), data: { draft: { seats: [] } } });
    await settle();
    expect(h.screens).toHaveLength(1);
    expect(route.ready).toBe(true);
  });
});
