// @vitest-environment happy-dom
/**
 * The mounted room deck picker route, with the scene hand-off, the decks and the flow stubbed: a page that goes in the same
 * tick as the scene hands it its visit starts nothing (no deck worker reads, no room listener).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  waiting: [] as ((visit: unknown) => void)[],
  /** Everything `#start` would allocate, counted. */
  allocated: 0,
}));

// The Phaser-backed neighbours (a canvas context the test DOM has not got) are not what is under test.
vi.mock("phaser", () => ({ default: { Scene: class {}, Scenes: { Events: {} } } }));
vi.mock("../../../../scenes/room-deck-picker.js", () => ({
  whenRoomDeckPickerVisit: () => new Promise((resolve) => h.waiting.push(resolve)),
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
vi.mock("../../../../platform/room.js", () => ({
  warmDeckWorker: () => {
    h.allocated++;
  },
}));
vi.mock("../../../../shared/stores/room-deck-picker.store.js", () => ({
  RoomDeckPickerStore: class {
    readonly preview = true;
    decks: unknown = null;
    focusDeckId: string | null = null;
    constructor() {
      h.allocated++;
    }
    changed(): void {}
  },
}));
vi.mock("../../../../scenes/room-deck-picker/picker-decks.js", () => ({
  reducedMotion: () => false,
  PickerDecks: class {
    constructor() {
      h.allocated++;
    }
    destroy(): void {}
  },
}));
vi.mock("../../../../scenes/room-deck-picker/picker-flow.js", () => ({
  PickerFlow: class {
    constructor() {
      h.allocated++;
    }
    listen(): void {}
    reload(): Promise<void> {
      return Promise.resolve();
    }
  },
}));
vi.mock("../../../../scenes/room-deck-picker/picker-fields.js", () => ({
  SEARCH_FIELD: "search",
  bindPickerFields: () => () => undefined,
}));
vi.mock("../../../../scenes/room-deck-picker/picker-page-model.js", () => ({ pickerPageModelOf: () => ({}) }));
vi.mock("../../../../scenes/room-deck-picker/picker-data.js", () => ({ installPickerDebug: () => undefined }));
vi.mock("../../../../language-change.js", () => ({
  onArtChange: () => () => undefined,
  onLanguageChange: () => () => undefined,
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
vi.mock("../../mc-room-deck-picker-page/mc-room-deck-picker-page.js", () => ({}));
vi.mock("../picker-route-focus.js", () => ({ pickerFocusHandlers: () => ({}), pickerStopsOf: () => null }));
vi.mock("../../../../ui/campaign-chrome.js", () => ({ campaignFrameOf: vi.fn() }));
vi.mock("../../../../content/pool.js", () => ({ currentPool: () => null }));
vi.mock("../../../../view/room-deck-details-model.js", () => ({ deckDetailsOf: () => null }));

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

const { McRoomDeckPickerRoute } = await import("../McRoomDeckPickerRoute.js");

const flush = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

const scene = { cameras: { main: { on: () => undefined, off: () => undefined } } };

describe("McRoomDeckPickerRoute", () => {
  it("starts the screen when the scene hands the visit over", async () => {
    const route = new McRoomDeckPickerRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: { seat: "s1", preset: false } });
    await flush();
    expect(h.allocated).toBeGreaterThan(0);
    expect(route.ready).toBe(true);
  });

  it("allocates nothing when the page goes in the same tick as its hand-off", async () => {
    const route = new McRoomDeckPickerRoute();
    document.body.append(route);
    // The scene hands the visit over, and in the same tick the page is removed (a restart, or another route).
    h.waiting.shift()!({ scene, data: { seat: "s1", preset: false } });
    route.remove();
    await flush();
    expect(h.allocated).toBe(0);
    expect(route.ready).toBe(false);
  });

  it("drops the old visit's hand-off when the page is put back in the same tick", async () => {
    const route = new McRoomDeckPickerRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: { seat: "s1", preset: false } });
    route.remove();
    document.body.append(route);
    await flush();
    // The old visit's hand-off started nothing; the new visit waits for its own.
    expect(h.allocated).toBe(0);
    expect(h.waiting).toHaveLength(1);
  });
});
