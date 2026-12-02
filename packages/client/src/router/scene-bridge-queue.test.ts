import { describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import { createRequire } from "node:module";
import { SCENES } from "../scenes/keys.js";
import { AppRouter } from "./app-router.js";
import { routeForPath } from "./routes.js";
import { installSceneBridge, type SceneClasses } from "./scene-bridge.js";

vi.mock("../ui/transitions.js", () => ({ requestScreen: vi.fn(() => true) }));

// Phaser's CommonJS sources are the real queue and plugin, not a stand-in. They are read by path because the package's
// `exports` map hides them, and a few of them touch the browser only when constructed.
const nodeRequire = createRequire(import.meta.url);
const phaserSrc = nodeRequire.resolve("phaser").replace(/dist[\\/].*$|src[\\/].*$/, "src/scene/");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const SceneManager: any = nodeRequire(`${phaserSrc}SceneManager.js`);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ScenePlugin: any = nodeRequire(`${phaserSrc}ScenePlugin.js`);

const CONST: { RUNNING: number; START: number; PENDING: number } = nodeRequire(`${phaserSrc}const.js`);
const RUNNING = CONST.RUNNING;
const OFF = CONST.PENDING;

/** Systems stand-in: only `start` / `wake` and the status the bridge reads; the manager and plugin are Phaser's own. */
class FakeSystems {
  readonly events = { once: () => {}, on: () => {}, emit: () => {} };
  readonly settings: { key: string; status: number };
  game: unknown;
  constructor(key: string) {
    this.settings = { key, status: OFF };
  }
  isActive = (): boolean => this.settings.status === RUNNING;
  isPaused = (): boolean => false;
  isSleeping = (): boolean => false;
  isTransitioning = (): boolean => false;
  shutdown(): void {
    this.settings.status = OFF;
  }
  start(): void {
    // The manager's own `bootScene` / `create` take it to RUNNING, as in the game.
    this.settings.status = CONST.START;
  }
  wake(): void {
    this.settings.status = RUNNING;
  }
}

/** The real SceneManager holding scene stubs, so a plugin call travels Phaser's own queue into `manager.start`. */
function realManager() {
  const game: { scene?: unknown; events: object } = { events: { once: () => {}, on: () => {} } };
  const manager = new SceneManager(game, undefined);
  game.scene = manager;
  manager.isBooted = true;
  const add = (key: string, status = OFF): { sys: FakeSystems } => {
    const sys = new FakeSystems(key);
    sys.game = game;
    sys.settings.status = status;
    const scene = { sys };
    manager.keys[key] = scene;
    manager.scenes.push(scene);
    return scene;
  };
  return { game, manager, add };
}

const setup = () => {
  const { game, manager, add } = realManager();
  const title = add(SCENES.title, RUNNING);
  add(SCENES.playerStats);
  add(SCENES.settings);
  add(SCENES.decks);
  const router = new AppRouter(undefined);
  const classes = { ScenePlugin, Systems: FakeSystems } as unknown as SceneClasses;
  const off = installSceneBridge(game as unknown as Phaser.Game, router, classes);
  return {
    manager,
    add,
    title,
    router,
    plugin: new ScenePlugin(title) as { launch(k: string): void; start(k: string): void },
    off,
  };
};

describe("the bridge against Phaser's real scene queue", () => {
  it("a scene.launch processed by the manager is an overlay, not a committed route", () => {
    const { manager, plugin, router, off } = setup();
    plugin.launch(SCENES.playerStats);
    manager.processQueue();
    expect(manager.keys[SCENES.playerStats].sys.isActive()).toBe(true);
    expect(router.current.id).toBe("title");
    off();
  });

  it("a launch that is not routed leaves the launch bookkeeping clean for a later screen start", () => {
    const { manager, plugin, router, off } = setup();
    plugin.launch(SCENES.settings);
    manager.processQueue();
    plugin.start(SCENES.decks);
    manager.processQueue();
    expect(router.current.id).toBe("decks");
    off();
  });

  it("a scene.run of an inactive routed scene processed by the manager is an overlay too", () => {
    const { manager, plugin, router, off } = setup();
    // Phaser's `run` queues a `run` op, which reaches `manager.start` for a scene that is not running.
    (plugin as unknown as { run(k: string): void }).run(SCENES.playerStats);
    manager.processQueue();
    expect(manager.keys[SCENES.playerStats].sys.isActive()).toBe(true);
    expect(router.current.id).toBe("title");
    off();
  });

  it("a launch or run the scene loader deferred behind a chunk keeps its overlay origin when it really runs", async () => {
    const { manager, plugin, router, off } = setup();
    // The loader wraps above the bridge (`main.ts`): it holds the plugin call until the import lands, then makes it.
    const proto = ScenePlugin.prototype as Record<string, (...args: unknown[]) => unknown>;
    let land = (): void => {};
    const chunk = { promise: new Promise<void>((resolve) => (land = resolve)) };
    const originals = { launch: proto.launch!, run: proto.run! };
    for (const name of ["launch", "run"] as const) {
      proto[name] = function (this: unknown, ...args: unknown[]) {
        void chunk.promise.then(() => originals[name].apply(this, args));
        return this;
      };
    }
    try {
      (plugin as unknown as { run(k: string): void }).run(SCENES.playerStats);
      plugin.launch(SCENES.decks);
      manager.processQueue();
      land();
      await chunk.promise;
      await Promise.resolve();
      manager.processQueue();
      expect(manager.keys[SCENES.playerStats].sys.isActive()).toBe(true);
      expect(manager.keys[SCENES.decks].sys.isActive()).toBe(true);
      expect(router.current.id).toBe("title");
    } finally {
      Object.assign(proto, originals);
      off();
    }
  });

  it("a start made from an overlay op for another key is still a screen start", () => {
    const { manager, plugin, router, off } = setup();
    // A scene that, while launched, starts a screen straight on the manager (a dev jump inside `create`).
    const stats = manager.keys[SCENES.playerStats].sys as FakeSystems;
    const start = stats.start.bind(stats);
    stats.start = () => {
      start();
      manager.start(SCENES.decks);
    };
    plugin.launch(SCENES.playerStats);
    manager.processQueue();
    expect(router.current.id).toBe("decks");
    off();
  });

  it("puts a queued overlay op back to Phaser's own name on teardown", () => {
    const { manager, plugin, router, off } = setup();
    plugin.launch(SCENES.playerStats);
    off();
    expect(manager._queue.map((entry: { op: string }) => entry.op)).toEqual(["start"]);
    manager.processQueue();
    expect(manager.keys[SCENES.playerStats].sys.isActive()).toBe(true);
    expect(router.current.id).toBe("title");
  });

  it("a scene.start of the same key afterwards still commits as a screen", () => {
    const { manager, plugin, router, off } = setup();
    plugin.launch(SCENES.playerStats);
    manager.processQueue();
    manager.keys[SCENES.playerStats].sys.settings.status = OFF;
    plugin.start(SCENES.playerStats);
    manager.processQueue();
    expect(router.current.id).toBe("stats");
    off();
  });
});

describe("a navigation whose start fails, against the real queue", () => {
  it("ends the pending request when the scene's start throws, and the next navigation goes through", () => {
    const { manager, add, plugin, router, off } = setup();
    add(SCENES.extras);
    router.drive((route) => (plugin.start(route.scene), true));
    const decks = manager.keys[SCENES.decks].sys as FakeSystems;
    decks.start = () => {
      throw new Error("create failed");
    };
    expect(router.navigate(routeForPath("/decks")!)).toBe(true);
    expect(router.pending?.route.id).toBe("decks");
    expect(() => manager.processQueue()).toThrow("create failed");
    manager._queue.length = 0;
    expect(router.pending).toBeNull();
    expect(router.current.id).toBe("title");
    // The next navigation is its own request and commits.
    manager.keys[SCENES.title].sys.settings.status = RUNNING;
    expect(router.navigate(routeForPath("/extras")!)).toBe(true);
    expect(router.pending?.route.id).toBe("extras");
    manager.processQueue();
    expect(router.current.id).toBe("extras");
    expect(router.pending).toBeNull();
    off();
  });

  it("ends the pending request when its scene never registered (a chunk that failed to load)", () => {
    const { manager, plugin, router, off } = setup();
    delete manager.keys[SCENES.decks];
    manager.scenes = manager.scenes.filter((scene: { sys: FakeSystems }) => scene.sys.settings.key !== SCENES.decks);
    router.drive((route) => (plugin.start(route.scene), true));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(router.navigate(routeForPath("/decks")!)).toBe(true);
    manager.processQueue();
    warn.mockRestore();
    expect(router.pending).toBeNull();
    off();
  });
});
