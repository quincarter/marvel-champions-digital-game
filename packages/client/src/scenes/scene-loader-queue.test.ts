import { afterEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import { createRequire } from "node:module";
import { AppRouter } from "../router/app-router.js";
import { routeForPath } from "../router/routes.js";
import { installSceneBridge, type SceneClasses } from "../router/scene-bridge.js";
import { SCENES } from "./keys.js";
import { LaunchTicket, withLaunchTicket } from "./launch-ticket.js";
import { installSceneLoader, isStartPending } from "./scene-loader.js";

vi.mock("../ui/transitions.js", () => ({ requestScreen: vi.fn(() => true) }));

/** Which chunks fail, and which are held back until the test lets them land. */
const chunks = vi.hoisted(() => ({ fail: new Set<string>(), hold: new Map<string, Promise<void>>() }));
vi.mock("./scene-table.js", async () => {
  const { SCENES: keys } = await import("./keys.js");
  const make = (key: string) => async (): Promise<unknown> => {
    await chunks.hold.get(key);
    if (chunks.fail.has(key)) throw new Error(`chunk ${key} failed`);
    return class {};
  };
  const lazy = [keys.decks, keys.deckActions, keys.extras, keys.playerStats];
  return { SCENE_LOADERS: Object.fromEntries(lazy.map((key) => [key, make(key)])) };
});

// Phaser's own CommonJS queue and plugin, read by path because the package's `exports` map hides them.
const nodeRequire = createRequire(import.meta.url);
const phaserSrc = nodeRequire.resolve("phaser").replace(/dist[\\/].*$|src[\\/].*$/, "src/scene/");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const SceneManager: any = nodeRequire(`${phaserSrc}SceneManager.js`);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ScenePlugin: any = nodeRequire(`${phaserSrc}ScenePlugin.js`);
const CONST: { RUNNING: number; START: number; PENDING: number } = nodeRequire(`${phaserSrc}const.js`);
const { RUNNING, PENDING: OFF } = CONST;

/** Systems stand-in: the status the manager and bridge read, and how many times the scene really started. */
class FakeSystems {
  private readonly handlers = new Map<string, Set<() => void>>();
  readonly events = {
    once: (name: string, fn: () => void) => {
      if (!this.handlers.has(name)) this.handlers.set(name, new Set());
      this.handlers.get(name)!.add(fn);
    },
    off: (name: string, fn: () => void) => void this.handlers.get(name)?.delete(fn),
    on: () => {},
    emit: (name: string) => {
      for (const fn of [...(this.handlers.get(name) ?? [])]) fn();
      this.handlers.delete(name);
    },
  };
  readonly settings: { key: string; status: number };
  starts = 0;
  game: unknown;
  constructor(key: string) {
    this.settings = { key, status: OFF };
  }
  isActive = (): boolean => this.settings.status === RUNNING || this.settings.status === CONST.START;
  isPaused = (): boolean => false;
  isSleeping = (): boolean => false;
  isTransitioning = (): boolean => false;
  shutdown(): void {
    this.settings.status = OFF;
    this.events.emit("shutdown");
  }
  start(): void {
    this.starts++;
    this.settings.status = CONST.START;
  }
  wake(): void {
    this.settings.status = RUNNING;
  }
}

const settle = async (): Promise<void> => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

let teardown = (): void => {};
afterEach(() => {
  teardown();
  chunks.fail.clear();
  chunks.hold.clear();
  vi.restoreAllMocks();
});

/** The real SceneManager with Title up and Extras registered; the bridge and then the loader installed, as in `main.ts`. */
function setup() {
  const game: { scene?: unknown; events: object } = { events: { once: () => {}, on: () => {} } };
  const manager = new SceneManager(game, undefined);
  game.scene = manager;
  manager.isBooted = true;
  const add = (key: string, status = OFF): { sys: FakeSystems; cameras: { main: { resetFX: () => void } } } => {
    const sys = new FakeSystems(key);
    sys.game = game;
    sys.settings.status = status;
    const scene = { sys, cameras: { main: { resetFX: vi.fn() } } };
    manager.keys[key] = scene;
    manager.scenes.push(scene);
    return scene;
  };
  // Registering a loaded chunk adds a stand-in scene rather than constructing a real one.
  manager.add = (key: string) => add(key);
  const title = add(SCENES.title, RUNNING);
  add(SCENES.extras);
  const router = new AppRouter(undefined);
  const off = installSceneBridge(game as unknown as Phaser.Game, router, {
    ScenePlugin,
    Systems: FakeSystems,
  } as unknown as SceneClasses);
  // The loader wraps the plugin's prototype for good; the bridge's teardown puts Phaser's own methods back.
  installSceneLoader(game as unknown as Phaser.Game, ScenePlugin, (key) => router.startFailed(key));
  teardown = off;
  const plugin = new ScenePlugin(title) as Phaser.Scenes.ScenePlugin;
  router.drive((route) => (plugin.start(route.scene), true));
  const sys = (key: string): FakeSystems | undefined => manager.keys[key]?.sys;
  return { manager, title, router, plugin, sys };
}

describe("a deferred start whose chunk fails, against Phaser's real queue", () => {
  for (const [what, failing] of [
    ["the destination's own chunk", SCENES.decks],
    ["a companion's chunk", SCENES.deckActions],
  ] as const) {
    it(`fails on ${what}: the start is dropped, the screen stays up and the next navigation commits`, async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      chunks.fail.add(failing);
      const { manager, title, router, plugin, sys } = setup();
      expect(router.navigate(routeForPath("/decks")!)).toBe(true);
      expect(isStartPending(plugin)).toBe(true);
      await settle();
      manager.processQueue();
      // Nothing was queued for the dropped start: Title was never stopped, and is faded back in.
      expect(manager._queue).toEqual([]);
      expect(title.sys.settings.status).toBe(RUNNING);
      expect(title.cameras.main.resetFX).toHaveBeenCalled();
      expect(sys(SCENES.decks)?.starts ?? 0).toBe(0);
      // The navigation to Decks is over (reported against Decks, not only the companion), and nothing is waiting.
      expect(router.pending).toBeNull();
      expect(router.current.id).toBe("title");
      expect(isStartPending(plugin)).toBe(false);
      expect(router.navigate(routeForPath("/extras")!)).toBe(true);
      manager.processQueue();
      expect(router.current.id).toBe("extras");
      expect(router.pending).toBeNull();
    });
  }
});

describe("a deferred start whose source scene ends before the chunk lands", () => {
  it("is dropped: the reopened source is not stopped, nothing starts, the navigation ends and no camera is restored", async () => {
    let land = (): void => {};
    chunks.hold.set(SCENES.decks, new Promise<void>((resolve) => (land = resolve)));
    const { manager, title, router, plugin, sys } = setup();
    expect(router.navigate(routeForPath("/decks")!)).toBe(true);
    expect(router.pending?.route.id).toBe("decks");
    // The source's visit ends and a new one begins before the import resolves (a forced direct start, a restart).
    expect(isStartPending(plugin)).toBe(true);
    title.sys.shutdown();
    title.sys.settings.status = RUNNING;
    // The new visit takes taps at once, not after the old chunk lands.
    expect(isStartPending(plugin)).toBe(false);
    land();
    await settle();
    manager.processQueue();
    expect(manager._queue).toEqual([]);
    expect(title.sys.settings.status).toBe(RUNNING);
    expect(sys(SCENES.decks)?.starts ?? 0).toBe(0);
    expect(title.cameras.main.resetFX).not.toHaveBeenCalled();
    expect(router.pending).toBeNull();
    expect(isStartPending(plugin)).toBe(false);
  });
});

describe("a deferred start whose chunk fails after its source scene restarted", () => {
  for (const [what, failing] of [
    ["the destination's chunk", SCENES.decks],
    ["a companion's chunk", SCENES.deckActions],
  ] as const) {
    it(`rejects ${what}: the failure is reported but the reopened source's camera is never reset`, async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      let fail = (): void => {};
      chunks.hold.set(failing, new Promise<void>((resolve) => (fail = resolve)));
      chunks.fail.add(failing);
      const { manager, title, router, plugin, sys } = setup();
      const failedKeys = vi.spyOn(router, "startFailed");
      expect(router.navigate(routeForPath("/decks")!)).toBe(true);
      // Visit A ends and visit B opens (same key) with its own fade in progress, before the import rejects.
      title.sys.shutdown();
      title.sys.settings.status = RUNNING;
      (title.cameras.main.resetFX as ReturnType<typeof vi.fn>).mockClear();
      fail();
      await settle();
      manager.processQueue();
      expect(title.cameras.main.resetFX).not.toHaveBeenCalled();
      expect(manager._queue).toEqual([]);
      expect(title.sys.settings.status).toBe(RUNNING);
      expect(sys(SCENES.decks)?.starts ?? 0).toBe(0);
      // A's navigation is still ended against its destination.
      expect(failedKeys).toHaveBeenCalledWith(SCENES.decks);
      expect(router.pending).toBeNull();
      expect(isStartPending(plugin)).toBe(false);
    });
  }
});

describe("an old deferred start's failure, scoped to its own request", () => {
  it("does not clear a newer pending request for the same destination", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let fail = (): void => {};
    chunks.hold.set(SCENES.decks, new Promise<void>((resolve) => (fail = resolve)));
    chunks.fail.add(SCENES.decks);
    const { router } = setup();
    const failedKeys = vi.spyOn(router, "startFailed");
    expect(router.navigate(routeForPath("/decks")!)).toBe(true);
    expect(router.navigate(routeForPath("/decks")!)).toBe(true);
    fail();
    // Each deferred call fails in its turn: the older one first, then the newer one.
    await settle();
    await settle();
    // Only the newest request for Decks reports its failure; the older one stays quiet.
    expect(failedKeys.mock.calls.filter(([key]) => key === SCENES.decks)).toHaveLength(1);
    expect(router.pending).toBeNull();
  });
});

describe("only a deferred screen start settles a navigation's failure", () => {
  it("a later bringToTop of the same screen that succeeds never hides the start's failure: the navigation clears", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let fail = (): void => {};
    // Decks' own chunk loads; its companion's fails, so the start fails while the bringToTop (Decks only) succeeds.
    chunks.hold.set(SCENES.deckActions, new Promise<void>((resolve) => (fail = resolve)));
    chunks.fail.add(SCENES.deckActions);
    const { router, plugin } = setup();
    const failedKeys = vi.spyOn(router, "startFailed");
    expect(router.navigate(routeForPath("/decks")!)).toBe(true);
    // A non-navigation call for the same key, deferred behind the start.
    plugin.bringToTop(SCENES.decks);
    fail();
    await settle();
    await settle();
    expect(failedKeys.mock.calls.some(([key]) => key === SCENES.decks)).toBe(true);
    expect(router.pending).toBeNull();
    expect(router.current.id).toBe("title");
  });
});

describe("a launch's ticket, carried through the loader and Phaser's queue", () => {
  const launch = (plugin: Phaser.Scenes.ScenePlugin, ticket: LaunchTicket): void =>
    void withLaunchTicket(ticket, () => plugin.launch(SCENES.playerStats));

  it("a launch taken back while its chunk loads is never made; a newer launch of the same key still starts", async () => {
    let land = (): void => {};
    chunks.hold.set(SCENES.playerStats, new Promise<void>((resolve) => (land = resolve)));
    const { manager, plugin, router, sys } = setup();
    const old = new LaunchTicket();
    const newer = new LaunchTicket();
    launch(plugin, old);
    old.cancel();
    launch(plugin, newer);
    land();
    await settle();
    expect(manager._queue).toHaveLength(1);
    manager.processQueue();
    expect(sys(SCENES.playerStats)?.starts).toBe(1);
    expect(newer.settled && !newer.cancelled).toBe(true);
    expect(router.current.id).toBe("title");
  });

  it("a queued launch taken back before the next step never starts; a newer launch of the same key still does", () => {
    const { manager, plugin, sys } = setup();
    manager.add(SCENES.playerStats);
    const old = new LaunchTicket();
    const newer = new LaunchTicket();
    launch(plugin, old);
    launch(plugin, newer);
    old.cancel();
    manager.processQueue();
    expect(sys(SCENES.playerStats)?.starts).toBe(1);
    expect(sys(SCENES.playerStats)?.isActive()).toBe(true);
    // A launch whose overlay has started can no longer be taken back.
    newer.cancel();
    expect(newer.cancelled).toBe(false);
  });

  it("a launch taken back while its import never answers does not hold up the navigation queued behind it", async () => {
    // Player Stats' import never settles.
    chunks.hold.set(SCENES.playerStats, new Promise<void>(() => undefined));
    const { manager, plugin, router, sys } = setup();
    const ticket = new LaunchTicket();
    launch(plugin, ticket);
    // Extras is registered, but a call made while another waits queues behind it.
    expect(router.navigate(routeForPath("/extras")!)).toBe(true);
    await settle();
    expect(manager._queue).toEqual([]);
    // The visit that launched it ends and takes the launch back: the start behind it now runs.
    ticket.cancel();
    await settle();
    manager.processQueue();
    expect(router.current.id).toBe("extras");
    expect(router.pending).toBeNull();
    expect(sys(SCENES.playerStats)).toBeUndefined();
  });

  it("a start whose source shuts down while its import never answers does not hold up the next one", async () => {
    chunks.hold.set(SCENES.decks, new Promise<void>(() => undefined));
    const { manager, title, router, plugin } = setup();
    expect(router.navigate(routeForPath("/decks")!)).toBe(true);
    title.sys.shutdown();
    title.sys.settings.status = RUNNING;
    await settle();
    expect(router.pending).toBeNull();
    plugin.start(SCENES.extras);
    await settle();
    manager.processQueue();
    expect(router.current.id).toBe("extras");
  });

  it("a launch with no ticket goes through as before", () => {
    const { manager, plugin, sys } = setup();
    manager.add(SCENES.playerStats);
    plugin.launch(SCENES.playerStats);
    manager.processQueue();
    expect(sys(SCENES.playerStats)?.starts).toBe(1);
  });
});
