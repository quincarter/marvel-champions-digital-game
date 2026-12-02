import { afterEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import { EventEmitter } from "node:events";
import { createRequire } from "node:module";
import { AppRouter } from "../router/app-router.js";
import { RouteVisit } from "../router/route-visit.js";
import { installSceneBridge, type SceneClasses } from "../router/scene-bridge.js";
import { SCENES } from "../scenes/keys.js";
import { installSceneLoader } from "../scenes/scene-loader.js";
import { hostOfScene, resetOverlayOwnersForTests, visitScreenHost, type ScreenHost } from "./screen-host.js";

vi.mock("../ui/transitions.js", () => ({ requestScreen: vi.fn(() => true) }));

/** Chunks the test holds back until it lets them land. */
const chunks = vi.hoisted(() => ({ hold: new Map<string, Promise<void>>() }));
vi.mock("../scenes/scene-table.js", async () => {
  const { SCENES: keys } = await import("../scenes/keys.js");
  const make = (key: string) => async (): Promise<unknown> => {
    await chunks.hold.get(key);
    return class {};
  };
  return { SCENE_LOADERS: { [keys.playerStats]: make(keys.playerStats) } };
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
  readonly events: EventEmitter;
  readonly settings: { key: string; status: number };
  starts = 0;
  game: unknown;
  constructor(key: string, events = new EventEmitter()) {
    this.events = events;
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
  chunks.hold.clear();
  resetOverlayOwnersForTests();
});

/**
 * The real SceneManager with Title up, the bridge and the scene loader installed as in `main.ts`, and Title as a Phaser
 * scene with a real Scene Plugin, so a host's launch travels the loader's wait and Phaser's queue.
 */
function setup() {
  const bus = { once: () => {}, on: () => {}, off: () => {} };
  const game: { scene?: unknown; events: object } = { events: bus };
  const manager = new SceneManager(game, undefined);
  game.scene = manager;
  manager.isBooted = true;
  const add = (key: string, status = OFF): Record<string, unknown> & { sys: FakeSystems } => {
    const events = new EventEmitter();
    const sys = new FakeSystems(key, events);
    sys.game = game;
    sys.settings.status = status;
    const scene = { sys, events, input: { enabled: true }, game };
    manager.keys[key] = scene;
    manager.scenes.push(scene);
    return scene;
  };
  manager.add = (key: string) => add(key);
  const title = add(SCENES.title, RUNNING);
  title.scene = new ScenePlugin(title);
  const router = new AppRouter(undefined);
  const off = installSceneBridge(game as unknown as Phaser.Game, router, {
    ScenePlugin,
    Systems: FakeSystems,
  } as unknown as SceneClasses);
  installSceneLoader(game as unknown as Phaser.Game, ScenePlugin, (key) => router.startFailed(key));
  teardown = off;
  /** A visit to the page over Title whose teardown stops its overlay, as a routed page's `onEnd` does. */
  const visitHost = (stopOnEnd = true): { visit: RouteVisit; host: ScreenHost } => {
    const visit = new RouteVisit();
    const host = visitScreenHost(hostOfScene(title as unknown as Phaser.Scene), visit);
    if (stopOnEnd) host.onEnd(() => host.stopOwn(SCENES.playerStats));
    return { visit, host };
  };
  const starts = (): number => (manager.keys[SCENES.playerStats]?.sys as FakeSystems | undefined)?.starts ?? 0;
  return { manager, visitHost, starts, title };
}

describe("visit teardown takes back an overlay launch still on its way", () => {
  it("while its chunk is still importing: the launch is never made", async () => {
    let land = (): void => {};
    chunks.hold.set(SCENES.playerStats, new Promise<void>((resolve) => (land = resolve)));
    const { manager, visitHost, starts } = setup();
    const a = visitHost();
    a.host.launch(SCENES.playerStats);
    a.visit.end();
    land();
    await settle();
    manager.processQueue();
    expect(manager._queue).toEqual([]);
    expect(starts()).toBe(0);
  });

  it("while its chunk is importing, with a newer visit's launch of the same key, which still starts", async () => {
    let land = (): void => {};
    chunks.hold.set(SCENES.playerStats, new Promise<void>((resolve) => (land = resolve)));
    const { manager, visitHost, starts } = setup();
    const a = visitHost();
    a.host.launch(SCENES.playerStats);
    const b = visitHost();
    b.host.launch(SCENES.playerStats);
    a.visit.end();
    land();
    await settle();
    manager.processQueue();
    expect(starts()).toBe(1);
    expect(manager.keys[SCENES.playerStats].sys.isActive()).toBe(true);
  });

  it("while it is queued for Phaser's next step: it never starts", () => {
    const { manager, visitHost, starts } = setup();
    manager.add(SCENES.playerStats);
    const a = visitHost();
    a.host.launch(SCENES.playerStats);
    expect(manager._queue).toHaveLength(1);
    a.visit.end();
    manager.processQueue();
    expect(starts()).toBe(0);
  });

  it("while it is queued, with a newer visit's launch of the same key, which still starts", () => {
    const { manager, visitHost, starts } = setup();
    manager.add(SCENES.playerStats);
    const a = visitHost();
    a.host.launch(SCENES.playerStats);
    const b = visitHost();
    b.host.launch(SCENES.playerStats);
    a.visit.end();
    manager.processQueue();
    expect(starts()).toBe(1);
    expect(manager.keys[SCENES.playerStats].sys.isActive()).toBe(true);
    // The newer visit still owns it, and its own teardown closes it.
    b.visit.end();
    manager.processQueue();
    expect(manager.keys[SCENES.playerStats].sys.isActive()).toBe(false);
  });
});

describe("a visit that ends without stopOwn", () => {
  it("never lets a launch still importing its chunk appear over the next page", async () => {
    let land = (): void => {};
    chunks.hold.set(SCENES.playerStats, new Promise<void>((resolve) => (land = resolve)));
    const { manager, visitHost, starts } = setup();
    const a = visitHost(false);
    a.host.launch(SCENES.playerStats);
    a.visit.end();
    land();
    await settle();
    manager.processQueue();
    expect(starts()).toBe(0);
  });

  it("never starts a launch still queued for Phaser's next step", () => {
    const { manager, visitHost, starts } = setup();
    manager.add(SCENES.playerStats);
    const a = visitHost(false);
    a.host.launch(SCENES.playerStats);
    a.visit.end();
    manager.processQueue();
    expect(starts()).toBe(0);
  });

  it("leaves an overlay that is already up", () => {
    const { manager, visitHost, starts } = setup();
    manager.add(SCENES.playerStats);
    const a = visitHost(false);
    a.host.launch(SCENES.playerStats);
    manager.processQueue();
    a.visit.end();
    manager.processQueue();
    expect(starts()).toBe(1);
    expect(manager.keys[SCENES.playerStats].sys.isActive()).toBe(true);
  });
});

describe("the claim on a lazily loaded overlay", () => {
  it("ends when it closes, so the old host cannot stop a later direct launch of the key", async () => {
    let land = (): void => {};
    chunks.hold.set(SCENES.playerStats, new Promise<void>((resolve) => (land = resolve)));
    const { manager, visitHost, starts } = setup();
    const a = visitHost(false);
    a.host.launch(SCENES.playerStats);
    land();
    await settle();
    manager.processQueue();
    expect(starts()).toBe(1);
    manager.keys[SCENES.playerStats].sys.shutdown();
    // Someone opens the same key with no host.
    manager.keys[SCENES.title].scene.launch(SCENES.playerStats);
    manager.processQueue();
    expect(starts()).toBe(2);
    a.host.stopOwn(SCENES.playerStats);
    manager.processQueue();
    expect(manager.keys[SCENES.playerStats].sys.isActive()).toBe(true);
  });
});

describe("a visit stopping the overlay it owns", () => {
  it("stops only its running instance: the scene host's own launch of the key still on its way still starts", () => {
    const { manager, starts, title } = setup();
    manager.add(SCENES.playerStats);
    // The visit's own scene host, which the scene keeps using for its own launches.
    const screen = hostOfScene(title as unknown as Phaser.Scene);
    const a = { host: visitScreenHost(screen, new RouteVisit()) };
    a.host.launch(SCENES.playerStats);
    manager.processQueue();
    expect(starts()).toBe(1);
    // Another owner (that scene host itself) queues the key again before the visit closes its instance.
    screen.launch(SCENES.playerStats);
    a.host.stopOwn(SCENES.playerStats);
    manager.processQueue();
    expect(starts()).toBe(2);
    expect(manager.keys[SCENES.playerStats].sys.isActive()).toBe(true);
  });
});
