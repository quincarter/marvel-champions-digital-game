/**
 * Loads screens on demand (issue #226): only Boot, Title and the always-on chrome are registered at start
 * (`EAGER_SCENES`); every other scene is a dynamic import (`scene-table.ts`) registered with `scene.add` the first
 * time something starts, launches or runs it, or ahead of time in idle slots (`startIdlePreload`).
 *
 * The ~300 call sites that start a scene do not change. `installSceneLoader` wraps the Scene Plugin's `start`,
 * `launch`, `run`, `switch` and `bringToTop` once: a call that names a scene which is not registered yet waits for its
 * chunk, then makes the original call. While any such call is waiting, later calls queue behind it, so a
 * `launch(A)` then `bringToTop(A)` (or a `start(Board)` then `launch(Pause)`) still run in the order they were made.
 * `start` defers the whole call, including the stop of the calling scene, so the screen being left stays up (it is
 * already faded out by `goToScreen`) until the next one can begin: no black gap beyond the fade. A call whose chunk (or a
 * companion's) fails to load is dropped whole and reported against the scene it was for: a dropped `start` leaves the
 * screen that asked up and fades it back in. A launch made with a ticket (`launch-ticket.ts`) taken back while it waits is
 * dropped too.
 *
 * Phaser's own answers for an unregistered key are harmless for the rest: `scene.get` is null, `isActive` and
 * `isVisible` are null, `stop`, `sleep` and `getIndex` do nothing. The few sites that read a scene they just launched
 * (`scene.get(SCENES.unlocks).events…`) are covered by `COMPANIONS` (`scene-order.ts`): the screen that does it only
 * starts once its sheets are registered.
 */

import type Phaser from "phaser";
import {
  DEV_ONLY_SCENES,
  EAGER_SCENES,
  IdlePreloader,
  idleSlot,
  insertionIndex,
  needed,
  preloadOrder,
} from "./scene-order.js";
import { isStartCancelled } from "../router/cancelled-starts.js";
import { currentLaunchTicket, withLaunchTicket } from "./launch-ticket.js";
import { SCENE_LOADERS } from "./scene-table.js";

type Key = string | Phaser.Scene | undefined;
type PluginMethod = (this: Phaser.Scenes.ScenePlugin, key: Key, ...rest: unknown[]) => unknown;

/** The keys that load on demand. */
export const LAZY_SCENE_KEYS: readonly string[] = Object.keys(SCENE_LOADERS);

/**
 * Plugins with a `start` waiting on a chunk, so `goToScreen` can ignore a second tap during the wait. Keyed to that one
 * call: Phaser keeps the plugin across a restart, so the call's own mark is what it takes off (when it settles, or as soon
 * as the scene that asked shuts down), never a newer visit's.
 */
const startPending = new WeakMap<Phaser.Scenes.ScenePlugin, object>();

export function isStartPending(plugin: Phaser.Scenes.ScenePlugin): boolean {
  return startPending.has(plugin);
}

/** Gives the screen whose `start` was dropped its picture back: the hand-over's fade out (`goToScreen`) is undone. */
function restoreScreen(plugin: Phaser.Scenes.ScenePlugin): void {
  const scene = (plugin as { scene?: Partial<Phaser.Scene> }).scene;
  scene?.cameras?.main?.resetFX?.();
}

/** Watches the plugin's own scene for the end of its current visit (its `shutdown` event, which a restart also fires). */
function sourceShutdown(
  plugin: Phaser.Scenes.ScenePlugin,
  onEnded: () => void,
): { hasEnded: () => boolean; release: () => void } {
  const events = (plugin as { systems?: { events?: Phaser.Events.EventEmitter } }).systems?.events;
  let ended = false;
  const onShutdown = (): void => {
    ended = true;
    onEnded();
  };
  events?.once?.("shutdown", onShutdown);
  return { hasEnded: () => ended, release: () => events?.off?.("shutdown", onShutdown) };
}

export interface SceneLoader {
  /** Loads and registers `key`; resolves at once when it already is. */
  load(key: string): Promise<void>;
  isRegistered(key: string): boolean;
}

let installed: SceneLoader | null = null;

/** The loader `installSceneLoader` made, or null before it ran (and in tests). */
export function sceneLoader(): SceneLoader | null {
  return installed;
}

export function installSceneLoader(
  game: Phaser.Game,
  ScenePlugin: typeof Phaser.Scenes.ScenePlugin,
  /** Told the scene a deferred call was for when its chunk failed to load: the router ends a navigation to it. */
  onFailed: (key: string, data?: object) => void = () => {},
): SceneLoader {
  const manager = game.scene;
  const loading = new Map<string, Promise<void>>();

  const isRegistered = (key: string): boolean => manager.getScene(key) !== null;
  const isLazy = (key: unknown): key is string => typeof key === "string" && key in SCENE_LOADERS;
  const missing = (keys: readonly string[]): string[] => keys.filter((key) => isLazy(key) && !isRegistered(key));

  /**
   * The newest deferred screen start (`start` / `switch`) that named each key, as its screen or a companion. Only a screen
   * start is a navigation the router waits on: an overlay `launch` / `run` or a `bringToTop` of the same key never takes
   * this place, so it can neither hide a start's failure nor settle a navigation it is not.
   */
  const newest = new Map<string, { readonly navigates: boolean }>();

  const register = (key: string, scene: new () => Phaser.Scene): void => {
    if (isRegistered(key)) return;
    manager.add(key, scene, false);
    const added = manager.getScene(key);
    if (!added) return;
    // `add` appends; slot it back where `main.ts` used to register it, so overlays draw over their screens.
    const list = manager.scenes;
    list.splice(list.indexOf(added), 1);
    list.splice(
      insertionIndex(
        list.map((other) => other.sys.settings.key),
        key,
      ),
      0,
      added,
    );
  };

  const load = (key: string): Promise<void> => {
    if (isRegistered(key)) return Promise.resolve();
    const loader = SCENE_LOADERS[key];
    if (!loader) return Promise.resolve();
    let pending = loading.get(key);
    if (!pending) {
      pending = loader()
        .then((scene) => register(key, scene))
        .finally(() => loading.delete(key));
      loading.set(key, pending);
    }
    return pending;
  };

  /** A call for `target` that will never run: the scene it was for failed, and so did each of its missing companions. */
  const failed = (
    request: { readonly navigates: boolean } | undefined,
    target: string,
    keys: readonly string[],
    data?: object,
  ): void => {
    // The router clears a pending navigation by scene key, so only the newest deferred screen start for a key may report
    // it: an older start's failure must not end a newer start of the same screen, which settles (or fails) on its own. A
    // call that is not a screen start reports only while no screen start for that key is waiting. (A waiter on an older
    // start's own hand-off data is settled by the newer start's commit, or by its deadline.)
    const report = (key: string): void => {
      if (request === undefined) onFailed(key, data);
      else if (request.navigates ? newest.get(key) === request : !newest.has(key)) onFailed(key, data);
    };
    report(target);
    for (const key of missing(keys)) if (key !== target) report(key);
  };

  // Deferred calls run one after another in the order they were made.
  let waiting = 0;
  let tail: Promise<void> = Promise.resolve();
  interface Deferred {
    readonly target: string;
    readonly keys: readonly string[];
    /** A screen start (`start` / `switch`): a navigation the router waits on. */
    readonly navigates: boolean;
    /** The hand-off object of a start, by reference: what the router's listeners tell this call's failure or start by. */
    readonly data?: object | undefined;
    readonly run: () => void;
    /** The call was dropped (a chunk failed): undo what asking for it already did to the screen that asked. */
    readonly onDropped?: (() => void) | undefined;
    readonly onSettled?: (() => void) | undefined;
    /** True once the scene that asked has shut down: its visit is over, so the call is never made (and no fade is undone). */
    readonly stale?: (() => boolean) | undefined;
    /** True once the call was taken back (its launch ticket was cancelled): it is dropped quietly, never reported. */
    readonly takenBack?: (() => boolean) | undefined;
    /**
     * Settles once the call is abandoned (taken back, or its source's visit ended). Its chunk wait is raced against this,
     * so an import that never answers for a call nobody wants any more never holds the calls queued behind it.
     */
    readonly abandoned?: Promise<void> | undefined;
  }
  const defer = ({
    target,
    keys,
    navigates,
    data,
    run,
    onDropped,
    onSettled,
    stale,
    takenBack,
    abandoned,
  }: Deferred): void => {
    waiting++;
    const request = { navigates };
    const named = navigates ? [target, ...keys] : [];
    for (const key of named) newest.set(key, request);
    tail = tail
      .then(() => {
        const loaded = Promise.all(keys.map(load)).then(
          () => true,
          (error: unknown) => {
            console.error("[mc] loading a screen failed:", error);
            return false;
          },
        );
        // The chunk keeps loading (and registers when it lands); only this call stops waiting for it.
        return abandoned ? Promise.race([loaded, abandoned.then(() => false)]) : loaded;
      })
      .then((loaded) => {
        if (takenBack?.()) return;
        // Any chunk the call needs failed (or did not register its scene): the call is dropped whole, never made against a
        // scene that is not there. A deferred `start` would otherwise queue the caller's stop and leave no screen up.
        const broken = !loaded || missing(keys).length > 0;
        // The asking scene shut down while the chunk loaded (a direct manager start, a restart): its `start` / `switch`
        // would stop or sleep whatever now holds its key. The navigation is over; the replacement's camera is left alone,
        // even when the chunk failed (the fade to undo was the old visit's, and the reopened scene's own may be running).
        // A start its requester gave up on while its chunk loaded (`router/cancelled-starts.ts`) is never made either.
        if (broken || stale?.() || isStartCancelled(data)) {
          failed(request, target, keys, data);
          if (!stale?.()) onDropped?.();
          return;
        }
        try {
          run();
        } catch (error) {
          console.error("[mc] a deferred scene call failed:", error);
        }
      })
      .finally(() => {
        waiting--;
        for (const key of named) if (newest.get(key) === request) newest.delete(key);
        onSettled?.();
      });
  };

  const proto = ScenePlugin.prototype as unknown as Record<string, PluginMethod>;
  const wrap = (name: "start" | "launch" | "run" | "switch" | "bringToTop"): void => {
    const original = proto[name]!;
    proto[name] = function (this: Phaser.Scenes.ScenePlugin, key: Key, ...rest: unknown[]): unknown {
      const target = key === undefined && name === "start" ? this.key : key;
      if (typeof target === "string") {
        const keys = name === "bringToTop" ? [target] : needed(target);
        if (waiting > 0 || missing(keys).length > 0) {
          // The launch's ticket (`launch-ticket.ts`) waits with it: one taken back meanwhile is never made.
          const ticket = currentLaunchTicket();
          const mark = {};
          if (name === "start") startPending.set(this, mark);
          const unmark = (): void => {
            if (startPending.get(this) === mark) startPending.delete(this);
          };
          let abandon = (): void => undefined;
          const abandoned = new Promise<void>((resolve) => (abandon = resolve));
          // Only a call that stops or sleeps the caller depends on the caller's visit lasting until it runs. Its scene's
          // next visit takes taps at once, not after the old chunk lands.
          const ends =
            name === "start" || name === "switch"
              ? sourceShutdown(this, () => {
                  unmark();
                  abandon();
                })
              : undefined;
          const offCancel = ticket?.onCancel(abandon);
          defer({
            stale: ends?.hasEnded,
            takenBack: ticket ? () => ticket.cancelled : undefined,
            abandoned: ends || ticket ? abandoned : undefined,
            target,
            keys,
            navigates: name === "start" || name === "switch",
            data: name === "start" ? (rest[0] as object | undefined) : undefined,
            run: () => {
              if (ticket?.cancelled) return;
              withLaunchTicket(ticket, () => original.call(this, key, ...rest));
            },
            // The screen that asked stays up: `goToScreen` faded it out for the hand-over, so it fades back in.
            onDropped: name === "start" ? () => restoreScreen(this) : undefined,
            onSettled: () => {
              ends?.release();
              offCancel?.();
              unmark();
            },
          });
          return this;
        }
      }
      return original.call(this, key, ...rest);
    };
  };
  for (const name of ["start", "launch", "run", "switch", "bringToTop"] as const) wrap(name);

  // `game.scene.start("X")` from the console or a test reaches the manager directly. It needs the scene's companions
  // as much as the Scene Plugin's start does: the Board reads the villain phase sheet in `create`.
  for (const name of ["start", "run"] as const) {
    const original = manager[name].bind(manager) as (key: Key, data?: object) => unknown;
    (manager as unknown as Record<string, unknown>)[name] = (key: Key, data?: object): unknown => {
      const keys = typeof key === "string" ? missing(needed(key)) : [];
      if (keys.length > 0) {
        void Promise.all(keys.map(load)).then(
          () => original(key, data),
          (error: unknown) => {
            console.error("[mc] loading a screen failed:", error);
            if (typeof key === "string") failed(undefined, key, keys, data);
          },
        );
        return manager;
      }
      return original(key, data);
    };
  }

  installed = { load, isRegistered };
  return installed;
}

/**
 * Loads the screens nobody has asked for yet, one per idle slot, likeliest-next first. Call once Title has drawn.
 */
export function startIdlePreload(loader: SceneLoader): IdlePreloader {
  const preloader = new IdlePreloader({
    keys: preloadOrder(LAZY_SCENE_KEYS.filter((key) => !EAGER_SCENES.includes(key) && !DEV_ONLY_SCENES.has(key))),
    load: (key) => loader.load(key),
    schedule: idleSlot,
    done: (key) => loader.isRegistered(key),
  });
  preloader.start();
  return preloader;
}
