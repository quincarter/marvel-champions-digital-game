// @vitest-environment happy-dom
/**
 * The mounted How to play route, with the scene hand-off, the flow and the guide prefs stubbed: a page that goes in the same
 * tick as the scene hands it its visit starts nothing, one put back waits for its own hand-off, and a guide prefs change
 * (a lesson finished elsewhere) after the page left draws nothing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  waiting: [] as ((visit: unknown) => void)[],
  /** Everything `#start` would allocate, counted. */
  allocated: 0,
  /** The guide prefs listeners each start registers. */
  prefs: [] as (() => void)[],
  /** The store's `changed()` calls. */
  changes: 0,
}));

vi.mock("phaser", () => ({ default: { Scene: class {}, Scenes: { Events: {} } } }));
vi.mock("../../../../scenes/how-to-play.js", () => ({
  howToPlayVisits: { when: () => new Promise((resolve) => h.waiting.push(resolve)) },
}));
vi.mock("../../../../services/screen-host.js", () => ({
  hostOfScene: () => {
    h.allocated++;
    return {};
  },
  visitScreenHost: () => ({ alive: () => true }),
}));
vi.mock("../../../../scenes/how-to-play/flow.js", () => ({
  HowToPlayFlow: class {
    constructor() {
      h.allocated++;
    }
    build = () => ({ model: {}, mode: "narrow", modules: null });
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
vi.mock("../../mc-how-to-play-page/mc-how-to-play-page.js", () => ({}));
vi.mock("../../../../shared/stores/how-to-play.store.js", () => ({
  HowToPlayStore: class {
    st = { starting: false, modules: null };
    revision = 0;
    changed(): void {
      h.changes++;
    }
  },
}));
vi.mock("../../../../guide/guide-store.js", () => ({
  onGuidePrefsChange: (fn: () => void) => {
    h.prefs.push(fn);
    return () => undefined;
  },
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
  h.prefs.length = 0;
  h.allocated = 0;
  h.changes = 0;
});

const { McHowToPlayRoute } = await import("../McHowToPlayRoute.js");

const flush = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

const scene = { cameras: { main: { on: () => undefined, off: () => undefined } } };

describe("McHowToPlayRoute", () => {
  it("starts the screen when the scene hands the visit over", async () => {
    const route = new McHowToPlayRoute();
    document.body.append(route);
    expect(route.dataset.scene).toBe("HowToPlay");
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    expect(h.allocated).toBeGreaterThan(0);
    expect(route.ready).toBe(true);
  });

  it("allocates nothing when the page goes in the same tick as its hand-off", async () => {
    const route = new McHowToPlayRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    route.remove();
    await flush();
    expect(h.allocated).toBe(0);
    expect(route.ready).toBe(false);
  });

  it("drops the old visit's hand-off when the page is put back in the same tick, and starts on its own", async () => {
    const route = new McHowToPlayRoute();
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

  it("a guide prefs change that arrives after the page left draws nothing", async () => {
    const route = new McHowToPlayRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    const prefsChanged = h.prefs.shift()!;
    prefsChanged();
    expect(h.changes).toBe(1);
    h.changes = 0;
    route.remove();
    prefsChanged();
    await flush();
    expect(h.changes).toBe(0);
  });
});
