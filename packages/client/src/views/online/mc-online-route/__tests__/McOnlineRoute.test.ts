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
    constructor() {
      h.allocated++;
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

vi.mock("../../../../platform/room-server.js", () => ({ roomServerSetting: () => "" }));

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
});
