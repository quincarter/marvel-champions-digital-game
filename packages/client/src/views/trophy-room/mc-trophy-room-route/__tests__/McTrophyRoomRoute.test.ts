// @vitest-environment happy-dom
/**
 * The mounted Trophy Room route, with the scene hand-off, the flow and the reads stubbed: a page that goes in the same tick
 * as the scene hands it its visit starts nothing, one put back waits for its own hand-off, and a read finishing after the
 * page left draws nothing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  waiting: [] as ((visit: unknown) => void)[],
  /** Everything `#start` would allocate, counted. */
  allocated: 0,
  /** The pending "read progress again" each start asks for. */
  unlocks: [] as ((changed: boolean) => void)[],
  /** The store's `changed()` calls. */
  changes: 0,
}));

vi.mock("phaser", () => ({ default: { Scene: class {}, Scenes: { Events: {} } } }));
vi.mock("../../../../scenes/trophy-room.js", () => ({
  trophyRoomVisits: { when: () => new Promise((resolve) => h.waiting.push(resolve)) },
}));
vi.mock("../../../../services/screen-host.js", () => ({
  hostOfScene: () => {
    h.allocated++;
    return {};
  },
  visitScreenHost: () => ({ alive: () => true }),
}));
vi.mock("../../../../scenes/trophy-room/flow.js", () => ({
  TrophyRoomFlow: class {
    constructor() {
      h.allocated++;
    }
    build = () => ({ model: {}, rows: [], sheetRow: null });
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
    in(): void {}
    out(): void {}
    destroy(): void {}
  },
}));
vi.mock("../../mc-trophy-room-page/mc-trophy-room-page.js", () => ({}));
vi.mock("../../../../shared/stores/trophy-room.store.js", () => ({
  TrophyRoomStore: class {
    st = { rows: [], open: null, filtersOpen: false };
    revision = 0;
    changed(): void {
      h.changes++;
    }
  },
}));
vi.mock("../../../../progression/progression.js", () => ({
  onProgressRead: () => () => undefined,
  refreshUnlocks: () => new Promise<boolean>((resolve) => h.unlocks.push(resolve)),
}));
vi.mock("../../../../view/card-names.js", () => ({ cardNamesReady: () => true, loadCardNames: async () => undefined }));
vi.mock("../../../../view/card-text.js", () => ({ cardTextReady: () => true, loadCardText: async () => undefined }));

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
  h.unlocks.length = 0;
  h.allocated = 0;
  h.changes = 0;
});

const { McTrophyRoomRoute } = await import("../McTrophyRoomRoute.js");

const flush = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

const scene = { cameras: { main: { on: () => undefined, off: () => undefined } } };

describe("McTrophyRoomRoute", () => {
  it("starts the screen when the scene hands the visit over", async () => {
    const route = new McTrophyRoomRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    expect(h.allocated).toBeGreaterThan(0);
    expect(route.ready).toBe(true);
  });

  it("allocates nothing when the page goes in the same tick as its hand-off", async () => {
    const route = new McTrophyRoomRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    route.remove();
    await flush();
    expect(h.allocated).toBe(0);
    expect(route.ready).toBe(false);
  });

  it("drops the old visit's hand-off when the page is put back in the same tick, and starts on its own", async () => {
    const route = new McTrophyRoomRoute();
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

  it("a progress read that finishes after the page left draws nothing", async () => {
    const route = new McTrophyRoomRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    h.changes = 0;
    route.remove();
    h.unlocks.shift()!(true);
    await flush();
    expect(h.changes).toBe(0);
  });
});
