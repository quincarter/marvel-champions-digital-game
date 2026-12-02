import { describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import { EventEmitter } from "node:events";
import { createRequire } from "node:module";
import { SCENES } from "../scenes/keys.js";
import { requestAndAwaitCommit } from "../scenes/campaign/shared/await-route-commit.js";
import { AppRouter } from "./app-router.js";
import { routeForScene } from "./routes.js";
import { installSceneBridge, type SceneClasses } from "./scene-bridge.js";

vi.mock("../ui/transitions.js", () => ({ requestScreen: vi.fn(() => true) }));

// Phaser's own SceneManager and ScenePlugin (read by path, as `scene-bridge-queue.test.ts` does): the manager's `start` runs
// `Systems.start` and only then `bootScene` -> `create`, which is the order the readiness ack has to survive.
const nodeRequire = createRequire(import.meta.url);
const phaserSrc = nodeRequire.resolve("phaser").replace(/dist[\\/].*$|src[\\/].*$/, "src/scene/");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const SceneManager: any = nodeRequire(`${phaserSrc}SceneManager.js`);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ScenePlugin: any = nodeRequire(`${phaserSrc}ScenePlugin.js`);
const CONST: { RUNNING: number; START: number; PENDING: number } = nodeRequire(`${phaserSrc}const.js`);

/** Systems stand-in with a real event emitter, so Phaser's CREATE event reaches the bridge's listener. */
class FakeSystems {
  readonly events = new EventEmitter();
  readonly settings: { key: string; status: number; data?: unknown };
  game: unknown;
  constructor(key: string) {
    this.settings = { key, status: CONST.PENDING };
  }
  isActive = (): boolean => this.settings.status === CONST.RUNNING;
  isPaused = (): boolean => false;
  isSleeping = (): boolean => false;
  isTransitioning = (): boolean => false;
  shutdown(): void {
    this.settings.status = CONST.PENDING;
    this.events.emit("shutdown");
  }
  start(data?: unknown): void {
    this.settings.status = CONST.START;
    if (data) this.settings.data = data;
  }
  wake(): void {
    this.settings.status = CONST.RUNNING;
  }
}

function setup(create: () => void) {
  const game: { scene?: unknown; events: object } = { events: { once: () => {}, on: () => {} } };
  const manager = new SceneManager(game, undefined);
  game.scene = manager;
  manager.isBooted = true;
  const add = (key: string, status: number, own: Record<string, unknown> = {}) => {
    const sys = new FakeSystems(key);
    sys.game = game;
    sys.settings.status = status;
    const scene = { sys, ...own };
    manager.keys[key] = scene;
    manager.scenes.push(scene);
    return scene;
  };
  const title = add(SCENES.title, CONST.RUNNING);
  add(SCENES.decks, CONST.PENDING, { create });
  const router = new AppRouter(undefined);
  const classes = { ScenePlugin, Systems: FakeSystems } as unknown as SceneClasses;
  const off = installSceneBridge(game as unknown as Phaser.Game, router, classes);
  return { manager, router, off, plugin: new ScenePlugin(title) as { start(key: string, data?: object): void } };
}

describe("a start is ready when its scene's create has returned, against Phaser's real manager", () => {
  it("a destination whose create throws after Systems.start committed the route is a failed start, not an opened one", async () => {
    const { manager, router, plugin, off } = setup(() => {
      throw new Error("create failed");
    });
    const data = {};
    const waiting = requestAndAwaitCommit(() => (plugin.start(SCENES.decks, data), true), SCENES.decks, {
      router,
      data,
    });
    expect(() => manager.processQueue()).toThrow("create failed");
    // The route did commit (Systems.start ran), and the wait still ends false.
    expect(router.current.id).toBe("decks");
    expect(await waiting).toBe(false);
    off();
  });

  it("a destination whose create returns is ready, and only then does the wait end true", async () => {
    const seen: string[] = [];
    const { manager, router, plugin, off } = setup(() => void seen.push("create"));
    const data = {};
    const waiting = requestAndAwaitCommit(() => (plugin.start(SCENES.decks, data), true), SCENES.decks, {
      router,
      data,
    });
    void waiting.then(() => seen.push("settled"));
    manager.processQueue();
    expect(await waiting).toBe(true);
    expect(seen).toEqual(["create", "settled"]);
    off();
  });

  it("a scene shut down before its create ran is a failed start", async () => {
    const { manager, router, plugin, off } = setup(() => undefined);
    const data = {};
    const waiting = requestAndAwaitCommit(() => (plugin.start(SCENES.decks, data), true), SCENES.decks, {
      router,
      data,
    });
    // A preload that has not finished: Systems.start ran, `create` has not, then the scene is shut down.
    const decks = manager.keys[SCENES.decks];
    decks.create = (): void => {
      decks.sys.shutdown();
    };
    manager.processQueue();
    expect(await waiting).toBe(false);
    off();
  });

  it("a start of a route drawn by a Lit page is ready as soon as the page opens, on both start paths", async () => {
    const { manager, router, plugin, off } = setup(() => undefined);
    const offPage = router.registerPage(routeForScene(SCENES.decks)!);
    const viaPlugin = {};
    const first = requestAndAwaitCommit(() => (plugin.start(SCENES.decks, viaPlugin), true), SCENES.decks, {
      router,
      data: viaPlugin,
    });
    expect(await first).toBe(true);
    expect(router.current.id).toBe("decks");

    router.commit(routeForScene(SCENES.title)!);
    const viaManager = {};
    const second = requestAndAwaitCommit(() => (manager.start(SCENES.decks, viaManager), true), SCENES.decks, {
      router,
      data: viaManager,
    });
    expect(await second).toBe(true);
    offPage();
    off();
  });
});
