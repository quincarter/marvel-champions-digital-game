import { describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import { createRequire } from "node:module";
import { SCENES } from "../scenes/keys.js";
import { AppRouter } from "./app-router.js";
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
