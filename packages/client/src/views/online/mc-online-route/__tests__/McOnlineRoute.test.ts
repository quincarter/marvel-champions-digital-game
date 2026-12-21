// @vitest-environment happy-dom
/**
 * The mounted Play online route, with the scene hand-off, the flow and the poll stubbed: a page that goes in the same tick
 * as the scene hands it its visit starts nothing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  waiting: [] as ((visit: unknown) => void)[],
  /** Everything `#start` would allocate, counted. */
  allocated: 0,
  canFind: false,
  allowed: true,
  watches: [] as { stop: ReturnType<typeof vi.fn>; refresh: ReturnType<typeof vi.fn> }[],
  prompts: [] as boolean[],
  lanLook: null as null | (() => void),
  stores: [] as { lanAsk: boolean }[],
}));
vi.mock("../../../../platform/lan-support.js", () => ({ canFindLan: () => h.canFind }));
vi.mock("../../../../platform/lan.js", () => ({
  allowLan: async (prompt: boolean) => {
    h.prompts.push(prompt);
    return h.allowed;
  },
  watchLanRooms: () => {
    const watch = { stop: vi.fn(), refresh: vi.fn() };
    h.watches.push(watch);
    return watch;
  },
}));

// The Phaser-backed neighbours (a canvas context the test DOM has not got) are not what is under test.
vi.mock("phaser", () => ({ default: { Scene: class {}, Scenes: { Events: {} } } }));
vi.mock("../../../../scenes/online.js", () => ({
  whenOnlineVisit: () => new Promise((resolve) => h.waiting.push(resolve)),
}));
vi.mock("../../../../services/screen-host.js", () => ({
  hostOfScene: () => {
    h.allocated++;
    return {};
  },
  visitScreenHost: () => {
    h.allocated++;
    return { alive: () => true };
  },
}));
vi.mock("../../../../scenes/online/online-flow.js", () => ({
  OnlineFlow: class {
    constructor(deps: { lanLook: () => void; store: { lanAsk: boolean } }) {
      h.allocated++;
      h.lanLook = deps.lanLook;
      h.stores.push(deps.store);
    }
    begin(): void {}
  },
}));
vi.mock("../../../../platform/live-servers.js", () => ({
  watchListedRooms: () => {
    h.allocated++;
    return { stop: () => undefined, refresh: () => undefined };
  },
}));
vi.mock("../../../../scenes/online/online-closed-notice.js", () => ({ showClosedNotice: () => undefined }));
vi.mock("../../../../dom/control-glyphs.js", () => ({
  ControlGlyphs: class {
    constructor() {
      h.allocated++;
    }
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
vi.mock("../../mc-online-page/mc-online-page.js", () => ({}));
vi.mock("../../../../scenes/online/online-page-model.js", () => ({ buildOnlineModel: () => ({}) }));
vi.mock("../online-route-focus.js", () => ({ onlineFocusHandlers: () => ({}), onlineStopsOf: () => null }));
vi.mock("../../../../ui/campaign-chrome.js", () => ({ campaignFrameOf: vi.fn() }));
vi.mock("../../../../scenes/online/online-hidden.js", () => ({
  currentLiveHidden: () => ({ rooms: new Set(), hosts: new Map(), serverHost: "" }),
}));

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor() {
        h.allocated++;
      }
      observe(): void {}
      disconnect(): void {}
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
  h.waiting.length = 0;
  h.allocated = 0;
  h.canFind = false;
  h.allowed = true;
  h.watches.length = 0;
  h.prompts.length = 0;
  h.lanLook = null;
  h.stores.length = 0;
});

const { McOnlineRoute } = await import("../McOnlineRoute.js");

const flush = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

const scene = { cameras: { main: { on: () => undefined, off: () => undefined } } };

describe("McOnlineRoute", () => {
  it("starts the screen when the scene hands the visit over", async () => {
    const route = new McOnlineRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    expect(h.allocated).toBeGreaterThan(0);
    expect(route.ready).toBe(true);
  });

  it("allocates nothing when the page goes in the same tick as its hand-off", async () => {
    const route = new McOnlineRoute();
    document.body.append(route);
    // The scene hands the visit over, and in the same tick the page is removed (a restart, or another route).
    h.waiting.shift()!({ scene, data: {} });
    route.remove();
    await flush();
    expect(h.allocated).toBe(0);
    expect(route.ready).toBe(false);
  });

  it("drops the old visit's hand-off when the page is put back in the same tick", async () => {
    const route = new McOnlineRoute();
    document.body.append(route);
    const first = h.waiting.shift()!;
    first({ scene, data: {} });
    route.remove();
    document.body.append(route);
    await flush();
    // The old visit's hand-off started nothing; the new visit waits for its own.
    expect(h.allocated).toBe(0);
    expect(h.waiting).toHaveLength(1);
  });

  it("looks for no LAN games where the device cannot", async () => {
    const route = new McOnlineRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    expect(h.prompts).toEqual([]);
    expect(h.watches).toHaveLength(0);
  });

  it("watches the network without asking while the page is up, refreshes on return and stops on leaving", async () => {
    h.canFind = true;
    const route = new McOnlineRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    expect(h.prompts).toEqual([false]);
    expect(h.watches).toHaveLength(1);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(h.watches[0]!.refresh).toHaveBeenCalledTimes(1);
    route.remove();
    expect(h.watches[0]!.stop).toHaveBeenCalledTimes(1);
  });

  it("offers to look when the network is not allowed, and starts one watch when the player lets it", async () => {
    h.canFind = true;
    h.allowed = false;
    const route = new McOnlineRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    expect(h.stores[0]!.lanAsk).toBe(true);
    expect(h.watches).toHaveLength(0);
    h.allowed = true;
    h.lanLook!();
    h.lanLook!();
    await flush();
    expect(h.prompts).toEqual([false, true]);
    expect(h.stores[0]!.lanAsk).toBe(false);
    expect(h.watches).toHaveLength(1);
  });
});
