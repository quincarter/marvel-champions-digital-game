/**
 * Joins the router to the Phaser scene hosts that still draw every screen (layer 1 of the Lit routing rewrite).
 *
 * One lifecycle signal commits a route: a routed screen's scene **actually starting** (`Systems.start`, or `Systems.wake`
 * for a screen that `switch` brings back). Everything funnels there, so a start that Phaser queues, that the scene loader
 * defers behind a chunk import, that fails to load, or that a screen made on its own all do the right thing without the
 * bridge intercepting any entry point to guess:
 *  - a request that never produces a start never commits, and the address never names a screen that is not up;
 *  - `start`, `switch`, a queued start and a start after a deferred import all commit when, and only when, they happen.
 *
 * A routed scene is a *screen* when it starts while no other routed screen is running or paused: `scene.start` stops the
 * caller first, and `switch` puts it to sleep, so both leave none. A routed scene launched or run over a screen that stays
 * up (Your stats over Settings over Title) is an overlay, and changes nothing. A direct `game.scene.start(key)` (the
 * console, the dev jumps, a test) is a screen start whatever else is up.
 *
 * The other direction, `router.navigate(route, data)`, is the driver installed here: it opens the route through
 * `requestScreen` from the screen that is up (the same fade and chunk preload as any screen change) and reports whether
 * that was accepted. Later layers replace a route's scene with a Lit page; this file shrinks as they do.
 *
 * Every wrapper is removed by the returned teardown, so installing twice (a second game) never stacks.
 */
import type Phaser from "phaser";
import { currentLaunchTicket, LaunchTicket, withLaunchTicket } from "../scenes/launch-ticket.js";
import { requestScreen } from "../ui/transitions.js";
import type { AppRouter, CommitKind } from "./app-router.js";
import { isStartCancelled, markStartQueued } from "./cancelled-starts.js";
import { isReadyHeldForPage, noteStartReady } from "./start-acks.js";
import { emitSceneLifecycle } from "../services/scene-lifecycle.js";
import { routeForScene, type RouteDef } from "./routes.js";

type Key = string | Phaser.Scene | undefined;
type Method = (this: unknown, ...args: unknown[]) => unknown;

/** The Phaser classes whose prototypes carry the scene lifecycle; passed in so this file imports no Phaser value. */
export interface SceneClasses {
  readonly ScenePlugin: typeof Phaser.Scenes.ScenePlugin;
  readonly Systems: typeof Phaser.Scenes.Systems;
}

/** Scene Plugin calls that Phaser queues for the next step: each only wakes a sleeping loop. */
const QUEUED_OPS = [
  "start",
  "launch",
  "run",
  "stop",
  "switch",
  "pause",
  "resume",
  "sleep",
  "wake",
  "bringToTop",
  "remove",
];

/** Phaser's queued manager ops that can start a scene, and the bridge's names for them when an overlay queued them. */
const OVERLAY_OPS = { start: "mcOverlayStart", run: "mcOverlayRun" } as const;

interface SceneLike {
  readonly sys: {
    isActive(): boolean;
    isPaused(): boolean;
    readonly settings: { readonly key: string; readonly data?: unknown };
  };
}

/**
 * The screen that is up: the committed route's scene when it is running (a direct manager start can commit a new route
 * while an older routed scene is still active, so iteration order must not decide). When the committed scene is not
 * running (Boot's first frames, a sleeping screen), the first running routed scene stands in, or undefined when none is.
 */
const screenUp = (game: Phaser.Game, committed: RouteDef): Phaser.Scene | undefined => {
  const running = game.scene.getScenes(true);
  return (
    running.find((scene) => scene.sys.settings.key === committed.scene) ??
    running.find((scene) => routeForScene(scene.sys.settings.key) !== undefined)
  );
};

export function installSceneBridge(
  game: Phaser.Game,
  router: AppRouter,
  classes: SceneClasses,
  /** Told of every queued scene operation: Phaser runs them on the next step, so a sleeping loop must wake first. */
  onSceneOp: () => void = () => {},
): () => void {
  const undo: (() => void)[] = [];
  const wrap = (target: object, name: string, make: (original: Method) => Method): void => {
    const holder = target as Record<string, Method | undefined>;
    const original = holder[name];
    if (!original) return;
    holder[name] = make(original);
    undo.push(() => {
      holder[name] = original;
    });
  };

  for (const name of QUEUED_OPS) {
    wrap(
      classes.ScenePlugin.prototype,
      name,
      (original) =>
        function (this: unknown, ...args) {
          onSceneOp();
          return original.apply(this, args);
        },
    );
  }

  /** Opens a page route for a start; a page is usable once opened, so a waiter on its hand-off hears it ready at once. */
  const openedPage = (route: Parameters<AppRouter["openPage"]>[0], data: unknown): void => {
    const handoff = typeof data === "object" && data !== null ? data : undefined;
    router.openPage(route, handoff);
    if (handoff) noteStartReady(handoff);
  };

  // A route drawn by a Lit page has no scene to start: its scene key opens the page instead. `scene.start(key)` stops the
  // caller first, as it does for a scene.
  wrap(
    classes.ScenePlugin.prototype,
    "start",
    (original) =>
      function (this: unknown, ...args) {
        const key = (args[0] as Key) ?? (this as { key?: string }).key;
        const route = typeof key === "string" ? routeForScene(key) : undefined;
        if (!router.isPage(route)) return original.apply(this, args);
        onSceneOp();
        (this as { stop?: () => void }).stop?.();
        openedPage(route, args[1]);
        return this;
      },
  );

  /*
   * Where a manager start came from. A scene plugin's `launch` and `run` reach `manager.start` through Phaser's queue (a
   * `launch` queues a `start`; a `run` queues a `run`, which starts an inactive scene, or queues a `start` for one still
   * being added), exactly as a screen's own `scene.start` does, so the origin rides on the queue entry itself: while a
   * plugin `launch` / `run` of key K runs, the `start` / `run` ops it queues for K are renamed to the bridge's overlay ops,
   * which run the same manager method with K marked as an overlay's. The scene loader sits above these wrappers
   * (`main.ts`), so a call it defers behind a chunk is tagged when it really runs; an op that never reaches a start
   * leaves nothing behind.
   */
  let overlayTarget: string | undefined;
  const asOverlay = <T>(key: unknown, run: () => T): T => {
    const outer = overlayTarget;
    overlayTarget = typeof key === "string" ? key : undefined;
    try {
      return run();
    } finally {
      overlayTarget = outer;
    }
  };
  const manager = game.scene as unknown as Record<string, Method | undefined> & {
    readonly isBooted?: boolean;
    readonly _queue?: { op: string; data?: unknown }[];
    getScene?(key: string): unknown;
  };
  for (const [op, overlayOp] of Object.entries(OVERLAY_OPS)) {
    // Phaser calls a queued op as `op(keyA, keyB, data)`; an overlay op's third slot is its launch's ticket.
    manager[overlayOp] = function (this: unknown, key: unknown, data: unknown, ticket: unknown) {
      const own = ticket instanceof LaunchTicket ? ticket : undefined;
      // Taken back while it waited in the queue (`ScreenHost.stopOwn`): this launch never starts its overlay.
      if (own && !own.use()) return this;
      return withLaunchTicket(own, () => asOverlay(key, () => (manager[op] as Method).call(this, key, data)));
    };
  }
  wrap(
    manager,
    "queueOp",
    (original) =>
      function (this: unknown, ...args) {
        const [op, key] = args;
        // A queued start can no longer be taken back (`cancelled-starts.ts`): the source's stop is queued just ahead of it.
        if (op === "start" || op === "run") markStartQueued(args[2]);
        if (typeof op === "string" && op in OVERLAY_OPS && key !== undefined && key === overlayTarget) {
          args[0] = OVERLAY_OPS[op as keyof typeof OVERLAY_OPS];
          // Phaser's start / run ops leave the entry's `data` slot empty: it carries the launch's ticket to the next step.
          const ticket = currentLaunchTicket();
          if (ticket && args[3] === undefined) args[3] = ticket;
        }
        return original.apply(this, args);
      },
  );
  for (const name of ["launch", "run"]) {
    wrap(
      classes.ScenePlugin.prototype,
      name,
      (original) =>
        function (this: unknown, ...args) {
          return asOverlay(args[0], () => original.apply(this, args));
        },
    );
  }

  /**
   * A start's own throw, reported once: `bootScene` / `create` run inside `manager.start` for a scene without a preload (the
   * same error then reaches both wrappers), and alone from a loader's callback after an asynchronous preload.
   */
  let lastReported: unknown;
  /** How deep in a start's own calls this is: the de-duplication is per outermost start, never across starts. */
  let startDepth = 0;
  const inStart = <T>(run: () => T): T => {
    if (startDepth === 0) lastReported = undefined;
    startDepth++;
    try {
      return run();
    } finally {
      startDepth--;
    }
  };
  /** The readiness hooks a start's hand-off is waiting on (`Systems.start` below), dropped once that start has failed. */
  const readyHooks = new WeakMap<object, () => void>();
  const reportFailed = (key: string, data: object | undefined, error: unknown): void => {
    if (error === lastReported) return;
    lastReported = error;
    if (data) {
      readyHooks.get(data)?.();
      readyHooks.delete(data);
    }
    router.startFailed(key, data);
  };
  // `init` / `create` run after `Systems.start` committed the route: a throw there is this start's failure, by its hand-off.
  for (const name of ["bootScene", "create"]) {
    wrap(
      manager,
      name,
      (original) =>
        function (this: unknown, ...args) {
          try {
            return inStart(() => original.apply(this, args));
          } catch (error) {
            const settings = (args[0] as { sys?: SceneLike["sys"] } | undefined)?.sys?.settings;
            const data = settings?.data;
            if (settings)
              reportFailed(settings.key, typeof data === "object" && data !== null ? data : undefined, error);
            throw error;
          }
        },
    );
  }

  /** The key a manager start not made for an overlay is starting: a screen start whatever else is running. */
  let direct: string | undefined;
  wrap(
    manager,
    "start",
    (original) =>
      function (this: unknown, ...args) {
        onSceneOp();
        const key = args[0] as Key;
        if (typeof key !== "string") return original.apply(this, args);
        const route = routeForScene(key);
        if (router.isPage(route)) {
          // The page replaces whatever screen is up.
          for (const scene of game.scene.scenes as unknown as SceneLike[])
            if (routeForScene(scene.sys.settings.key) && scene.sys.isActive()) game.scene.stop(scene.sys.settings.key);
          openedPage(route, args[1]);
          return this;
        }
        // `Systems.start` runs inside this call (Phaser's `SceneManager#start`), so the mark lasts exactly as long as it.
        const handoff = args[1] as object | undefined;
        // A start its requester gave up on (`cancelled-starts.ts`) never begins: the last stop before `Systems.start`.
        if (isStartCancelled(handoff)) {
          router.startFailed(key, handoff);
          return this;
        }
        // Past this point the start can no longer be taken back: it commits, creates or fails on its own.
        markStartQueued(handoff);
        const outer = direct;
        direct = key === overlayTarget ? undefined : key;
        try {
          const result = inStart(() => original.apply(this, args));
          // A key the manager does not hold (a chunk that never registered): Phaser warns and starts nothing.
          if (manager.isBooted !== false && manager.getScene && !manager.getScene(key))
            router.startFailed(key, handoff);
          return result;
        } catch (error) {
          reportFailed(key, handoff, error);
          throw error;
        } finally {
          direct = outer;
        }
      },
  );

  /**
   * The scene is up: commit its route when it is a screen rather than an overlay. A `start` (a restart of the same
   * screen included) is a new visit; a `wake` brings back a screen that was put to sleep and is not.
   */
  const started = (sys: SceneLike["sys"], kind: CommitKind, handoff: object | undefined): void => {
    const key = sys.settings.key;
    const route = routeForScene(key);
    if (!route) return;
    const overlay =
      direct !== key &&
      (game.scene.scenes as unknown as SceneLike[]).some(
        (other) =>
          other.sys.settings.key !== key &&
          routeForScene(other.sys.settings.key) !== undefined &&
          (other.sys.isActive() || other.sys.isPaused()),
      );
    if (!overlay) router.commit(route, kind, handoff);
  };
  for (const name of ["start", "wake"] as const) {
    wrap(
      classes.Systems.prototype,
      name,
      (original) =>
        function (this: unknown, ...args) {
          const sys = this as SceneLike["sys"];
          // The hand-off object `scene.start(key, data)` carried, by reference: what a waiter on one start recognizes it by.
          const handoff = args[0] as object | undefined;
          let result: unknown;
          try {
            result = original.apply(this, args);
          } catch (error) {
            reportFailed(
              sys.settings.key,
              typeof handoff === "object" && handoff !== null ? handoff : undefined,
              error,
            );
            throw error;
          }
          started(sys, name, handoff);
          emitSceneLifecycle();
          // A started scene is not running until its create has finished: tell the listeners again then. A wake runs no
          // create, so it adds no hook (one per wake would pile up and all fire at the next real start).
          if (name === "start") {
            const events = (
              this as {
                events?: { once?(event: string, fn: () => void): void; off?(event: string, fn: () => void): void };
              }
            ).events;
            events?.once?.("create", emitSceneLifecycle);
            // The commit above is not the screen being usable: tell the waiter on this hand-off when `create` has returned
            // (Phaser's CREATE), or that the start failed when the scene shuts down before it. A throw in `init` / `create` is
            // reported by the manager wrappers below (`start-acks.ts`).
            if (typeof handoff === "object" && handoff !== null && events?.once) {
              const key = sys.settings.key;
              const detach = (): void => {
                events.off?.("create", ready);
                events.off?.("shutdown", shut);
                if (readyHooks.get(handoff) === detach) readyHooks.delete(handoff);
              };
              const ready = (): void => {
                detach();
                // A scene that only hosts a page leaves its readiness to that page (`start-acks.ts`, `pageReady`).
                if (!isReadyHeldForPage(handoff)) noteStartReady(handoff);
              };
              const shut = (): void => {
                detach();
                router.startFailed(key, handoff);
              };
              events.once("create", ready);
              events.once("shutdown", shut);
              readyHooks.set(handoff, detach);
            }
          }
          return result;
        },
    );
  }
  // The rest of a scene's life, for what follows which scenes are up (`services/scene-lifecycle.ts`).
  for (const name of ["shutdown", "sleep", "pause", "resume"]) {
    wrap(
      classes.Systems.prototype,
      name,
      (original) =>
        function (this: unknown, ...args) {
          const result = original.apply(this, args);
          emitSceneLifecycle();
          return result;
        },
    );
  }

  undo.push(
    router.drive((route, data) => {
      const from = screenUp(game, router.current);
      if (from) return requestScreen(from, route.scene, data);
      game.scene.start(route.scene, data);
      return true;
    }),
  );

  return () => {
    for (const fn of undo.splice(0).reverse()) fn();
    // An overlay op still queued goes back to Phaser's own name, so the next step does not call a method that is gone.
    // One taken back is dropped, and the rest leave their ticket behind (Phaser's own ops take no third argument).
    const queue = manager._queue ?? [];
    for (const [op, overlayOp] of Object.entries(OVERLAY_OPS)) {
      for (let i = queue.length - 1; i >= 0; i--) {
        const entry = queue[i]!;
        if (entry.op !== overlayOp) continue;
        if (entry.data instanceof LaunchTicket && entry.data.cancelled) {
          queue.splice(i, 1);
          continue;
        }
        entry.op = op;
        if (entry.data instanceof LaunchTicket) entry.data = undefined;
      }
      delete manager[overlayOp];
    }
  };
}
