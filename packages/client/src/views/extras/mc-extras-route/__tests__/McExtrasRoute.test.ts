// @vitest-environment happy-dom
/**
 * The mounted Extras route, with the scene hand-off, the flow and the reads stubbed: a page that goes in the same tick as
 * the scene hands it its visit starts nothing, one put back waits for its own hand-off, and a read finishing after the page
 * left draws nothing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  waiting: [] as ((visit: unknown) => void)[],
  /** Everything `#start` would allocate, counted. */
  allocated: 0,
  /** The pending "read the saves again" each start asks for. */
  unlocks: [] as ((changed: boolean) => void)[],
  /** The store's `changed()` calls. */
  changes: 0,
  /** The volume handles opened and closed. */
  volumes: { open: 0, closed: 0 },
  /** The faded-in calls. */
  faded: 0,
  /** The overlays the visit's host stopped at its end. */
  stopped: [] as string[],
  /** What `extras()` reads: the same object until a read changes it. */
  shelf: {},
}));

vi.mock("phaser", () => ({ default: { Scene: class {}, Scenes: { Events: {} } } }));
vi.mock("../../../../scenes/extras.js", () => ({
  PROMO_CHANGED: "promo-changed",
  extrasVisits: { when: () => new Promise((resolve) => h.waiting.push(resolve)) },
}));
vi.mock("../../../../services/screen-host.js", () => ({
  hostOfScene: () => {
    h.allocated++;
    return {};
  },
  visitScreenHost: () => ({ alive: () => true, stopOwn: (key: string) => h.stopped.push(key) }),
}));
vi.mock("../../../../scenes/extras/flow.js", () => ({
  ExtrasFlow: class {
    constructor() {
      h.allocated++;
    }
    build = () => ({});
    heard(): void {}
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
vi.mock("../../mc-extras-page/mc-extras-page.js", () => ({}));
vi.mock("../../../../shared/stores/extras.store.js", () => ({
  ExtrasState: class {
    leaving = false;
  },
  ExtrasStore: class {
    st = { leaving: false };
    revision = 0;
    changed(): void {
      h.changes++;
    }
  },
}));
vi.mock("../../../../audio/music-volume.js", () => ({
  musicVolume: {
    value: 50,
    subscribe: () => {
      h.volumes.open++;
      return { close: () => h.volumes.closed++ };
    },
  },
}));
vi.mock("../../../../progression/progression.js", () => ({
  extras: () => h.shelf,
  refreshUnlocks: () => new Promise<boolean>((resolve) => h.unlocks.push(resolve)),
}));
vi.mock("../../../../session.js", () => ({
  appSession: () => ({ music: null, settings: { reducedMotion: false } }),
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
  h.unlocks.length = 0;
  h.allocated = 0;
  h.changes = 0;
  h.volumes = { open: 0, closed: 0 };
  h.faded = 0;
  h.stopped.length = 0;
});

const { McExtrasRoute } = await import("../McExtrasRoute.js");

const flush = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

const scene = {
  cameras: { main: { on: () => undefined, off: () => undefined } },
  events: { on: () => undefined, off: () => undefined },
};

describe("McExtrasRoute", () => {
  it("starts the screen when the scene hands the visit over, and is a hover-large page named Extras", async () => {
    const route = new McExtrasRoute();
    document.body.append(route);
    expect(route.dataset.scene).toBe("Extras");
    expect(route.hasAttribute("data-hover-large")).toBe(true);
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    expect(h.allocated).toBeGreaterThan(0);
    expect(h.volumes.open).toBe(1);
    expect(route.ready).toBe(true);
  });

  it("stays on the void until the saves are read, then fades in and draws again only when the read changed something", async () => {
    const route = new McExtrasRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    expect(h.faded).toBe(0);
    h.changes = 0;
    h.unlocks.shift()!(false);
    await flush();
    expect(h.faded).toBe(1);
    expect(h.changes).toBe(0);
  });

  it("allocates nothing when the page goes in the same tick as its hand-off", async () => {
    const route = new McExtrasRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    route.remove();
    await flush();
    expect(h.allocated).toBe(0);
    expect(h.volumes.open).toBe(0);
    expect(route.ready).toBe(false);
  });

  it("drops the old visit's hand-off when the page is put back in the same tick, and starts on its own", async () => {
    const route = new McExtrasRoute();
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

  it("a read that finishes after the page left draws nothing, and the visit's end closes its volume and its viewer", async () => {
    const route = new McExtrasRoute();
    document.body.append(route);
    h.waiting.shift()!({ scene, data: {} });
    await flush();
    h.changes = 0;
    route.remove();
    expect(h.volumes.closed).toBe(1);
    expect(h.stopped).toEqual(["ExtrasViewerOverlay"]);
    h.unlocks.shift()!(true);
    await flush();
    expect(h.changes).toBe(0);
    expect(h.faded).toBe(0);
  });
});
