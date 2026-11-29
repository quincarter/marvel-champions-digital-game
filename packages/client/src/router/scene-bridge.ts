/**
 * Joins the router to the Phaser scene hosts that still draw every screen (layer 1 of the Lit routing rewrite).
 *
 *  - **Scene to route.** A screen navigates with `scene.start(key, data)`, through the Scene Plugin or `game.scene`. Both
 *    are wrapped (above `scenes/scene-loader.ts`'s own wrap), and a start that names a routed screen tells the router, so
 *    the address follows. The call goes on unchanged: nothing about a screen's own navigation, fade or data differs.
 *  - **Route to scene.** A route asked for with `router.navigate(route, data)` opens its scene: through `goToScreen`
 *    from the screen that is up (the same fade and chunk preload as any screen change), or a plain start when no screen
 *    is up yet.
 *
 * Later layers replace a route's scene with a Lit page; this file shrinks as they do.
 */
import type Phaser from "phaser";
import { goToScreen } from "../ui/transitions.js";
import { routeForScene } from "./routes.js";
import type { AppRouter, RouteChange } from "./app-router.js";

type Key = string | Phaser.Scene | undefined;
type StartMethod = (this: unknown, key: Key, ...rest: unknown[]) => unknown;

/** Scene Plugin calls that Phaser queues for the next step. */
const OTHER_OPS = ["launch", "run", "stop", "switch", "pause", "resume", "sleep", "wake", "bringToTop", "remove"];

/** The first running scene that is a routed screen, or undefined when none is up (Boot's first frames). */
function screenUp(game: Phaser.Game): Phaser.Scene | undefined {
  return game.scene.getScenes(true).find((scene) => routeForScene(scene.sys.settings.key) !== undefined);
}

/**
 * Installs both directions. `ScenePlugin` is passed in (not imported) so this file stays out of the entry chunk's Phaser
 * value imports, as `installSceneLoader` does. Returns the way to undo it, for tests.
 */
export function installSceneBridge(
  game: Phaser.Game,
  router: AppRouter,
  ScenePlugin: typeof Phaser.Scenes.ScenePlugin,
  /** Told of every queued scene operation: Phaser runs them on the next step, so a sleeping loop must wake first. */
  onSceneOp: () => void = () => {},
): () => void {
  const undo: (() => void)[] = [];

  // The other queued operations only wake the loop; they change no route.
  const others = ScenePlugin.prototype as unknown as Record<string, StartMethod | undefined>;
  for (const name of OTHER_OPS) {
    const original = others[name];
    if (!original) continue;
    others[name] = function (this: unknown, key: Key, ...rest: unknown[]): unknown {
      onSceneOp();
      return original.call(this, key, ...rest);
    };
    undo.push(() => {
      others[name] = original;
    });
  }

  const plugin = ScenePlugin.prototype as unknown as { start: StartMethod };
  const pluginStart = plugin.start;
  plugin.start = function (this: unknown, key: Key, ...rest: unknown[]): unknown {
    const target = key === undefined ? (this as { key?: string }).key : key;
    onSceneOp();
    if (typeof target === "string") router.noteScene(target);
    return pluginStart.call(this, key, ...rest);
  };
  undo.push(() => {
    plugin.start = pluginStart;
  });

  const manager = game.scene as unknown as { start: StartMethod };
  const managerStart = manager.start;
  manager.start = function (this: unknown, key: Key, ...rest: unknown[]): unknown {
    onSceneOp();
    if (typeof key === "string") router.noteScene(key);
    return managerStart.call(this, key, ...rest);
  };
  undo.push(() => {
    manager.start = managerStart;
  });

  undo.push(
    router.onChange((change: RouteChange) => {
      if (change.source !== "route") return;
      const from = screenUp(game);
      if (from) goToScreen(from, change.route.scene, change.data);
      else game.scene.start(change.route.scene, change.data);
    }),
  );

  return () => {
    for (const fn of undo.reverse()) fn();
  };
}
