// @vitest-environment happy-dom
/**
 * The mounted room lobby route, with the scene hand-off and the lobby's screen stubbed: a page that goes in the same tick
 * as the scene hands it its visit starts nothing (no screen, so no room listeners).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  waiting: [] as ((visit: unknown) => void)[],
  /** Everything `#start` would allocate, counted. */
  allocated: 0,
}));

// The Phaser-backed neighbours (a canvas context the test DOM has not got) are not what is under test.
vi.mock("phaser", () => ({ default: { Scene: class {}, Scenes: { Events: {} } } }));
vi.mock("../../../../scenes/room-lobby/lobby-scene.js", () => ({
  whenRoomLobbyVisit: () => new Promise((resolve) => h.waiting.push(resolve)),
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
vi.mock("../../../../scenes/room-lobby/lobby-screen.js", () => ({
  LobbyScreen: class {
    constructor() {
      h.allocated++;
    }
    begin(): boolean {
      return true;
    }
    attach(): (() => void)[] {
      return [];
    }
    openPreviewModes(): void {}
    alive(): boolean {
      return true;
    }
    buildModel(): object {
      return {};
    }
  },
}));
vi.mock("../../../../scenes/room-lobby/lobby-state.js", () => ({ lobbyStateFor: () => ({ room: { role: "host" } }) }));
vi.mock("../../../../platform/room.js", () => ({ roomState: () => ({ role: "host" }) }));
vi.mock("../../../../shared/stores/room-lobby.store.js", () => ({
  RoomLobbyStore: class {
    constructor(readonly st: unknown) {
      h.allocated++;
    }
    changed(): void {}
  },
}));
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
vi.mock("../../mc-room-lobby-page/mc-room-lobby-page.js", () => ({}));
vi.mock("../lobby-route-focus.js", () => ({ lobbyFocusHandlers: () => ({}) }));
vi.mock("../../../../ui/campaign-chrome.js", () => ({ campaignFrameOf: vi.fn() }));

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

const { McRoomLobbyRoute } = await import("../McRoomLobbyRoute.js");

const flush = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

const scene = { cameras: { main: { on: () => undefined, off: () => undefined } } };

describe("McRoomLobbyRoute", () => {
  it("starts the screen when the scene hands the visit over", async () => {
    const route = new McRoomLobbyRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    expect(h.allocated).toBeGreaterThan(0);
    expect(route.ready).toBe(true);
  });

  it("allocates nothing when the page goes in the same tick as its hand-off", async () => {
    const route = new McRoomLobbyRoute();
    document.body.append(route);
    // The scene hands the visit over, and in the same tick the page is removed (a restart, or another route).
    h.waiting.shift()!({ scene, data: {} });
    route.remove();
    await flush();
    expect(h.allocated).toBe(0);
    expect(route.ready).toBe(false);
  });

  it("drops the old visit's hand-off when the page is put back in the same tick", async () => {
    const route = new McRoomLobbyRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    route.remove();
    document.body.append(route);
    await flush();
    // The old visit's hand-off started nothing; the new visit waits for its own.
    expect(h.allocated).toBe(0);
    expect(h.waiting).toHaveLength(1);
  });
});
