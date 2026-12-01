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
import { requestScreen } from "../ui/transitions.js";
import type { AppRouter, CommitKind } from "./app-router.js";
import { emitSceneLifecycle } from "../services/scene-lifecycle.js";
import { routeForScene } from "./routes.js";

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

interface SceneLike {
  readonly sys: { isActive(): boolean; isPaused(): boolean; readonly settings: { readonly key: string } };
}

/** The first running scene that is a routed screen, or undefined when none is up (Boot's first frames). */
const screenUp = (game: Phaser.Game): Phaser.Scene | undefined =>
  game.scene.getScenes(true).find((scene) => routeForScene(scene.sys.settings.key) !== undefined);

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
        router.openPage(route, args[1] as object | undefined);
        return this;
      },
  );

  // Keys started straight on the manager: a screen start whatever else is running.
  const explicit = new Set<string>();
  /** Keys a scene plugin launched and the manager has not started yet. */
  const launched = new Set<string>();
  wrap(
    game.scene,
    "start",
    (original) =>
      function (this: unknown, ...args) {
        onSceneOp();
        const key = args[0] as Key;
        const route = typeof key === "string" ? routeForScene(key) : undefined;
        if (router.isPage(route)) {
          // The page replaces whatever screen is up.
          for (const scene of game.scene.scenes as unknown as SceneLike[])
            if (routeForScene(scene.sys.settings.key) && scene.sys.isActive()) game.scene.stop(scene.sys.settings.key);
          router.openPage(route, args[1] as object | undefined);
          return this;
        }
        // A `scene.launch` reaches the manager as a start too (Phaser queues it so): that is an overlay's start, not a screen's.
        if (typeof key === "string" && !launched.delete(key)) explicit.add(key);
        return original.apply(this, args);
      },
  );
  wrap(
    classes.ScenePlugin.prototype,
    "launch",
    (original) =>
      function (this: unknown, ...args) {
        if (typeof args[0] === "string") launched.add(args[0]);
        return original.apply(this, args);
      },
  );

  /**
   * The scene is up: commit its route when it is a screen rather than an overlay. A `start` (a restart of the same
   * screen included) is a new visit; a `wake` brings back a screen that was put to sleep and is not.
   */
  const started = (sys: SceneLike["sys"], kind: CommitKind): void => {
    const key = sys.settings.key;
    const route = routeForScene(key);
    if (!route) return;
    launched.delete(key);
    const direct = explicit.delete(key);
    const overlay =
      !direct &&
      (game.scene.scenes as unknown as SceneLike[]).some(
        (other) =>
          other.sys.settings.key !== key &&
          routeForScene(other.sys.settings.key) !== undefined &&
          (other.sys.isActive() || other.sys.isPaused()),
      );
    if (!overlay) router.commit(route, kind);
  };
  for (const name of ["start", "wake"] as const) {
    wrap(
      classes.Systems.prototype,
      name,
      (original) =>
        function (this: unknown, ...args) {
          const result = original.apply(this, args);
          started(this as SceneLike["sys"], name);
          emitSceneLifecycle();
          // A started scene is not running until its create has finished: tell the listeners again then. A wake runs no
          // create, so it adds no hook (one per wake would pile up and all fire at the next real start).
          if (name === "start")
            (this as { events?: { once?(event: string, fn: () => void): void } }).events?.once?.(
              "create",
              emitSceneLifecycle,
            );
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
      const from = screenUp(game);
      if (from) return requestScreen(from, route.scene, data);
      game.scene.start(route.scene, data);
      return true;
    }),
  );

  return () => {
    for (const fn of undo.splice(0).reverse()) fn();
    explicit.clear();
  };
}
