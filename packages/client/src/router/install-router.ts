/**
 * Starts routing for the game `main.ts` made: the shell follows the router, scene starts and routes follow each other
 * (`scene-bridge.ts`), and the loop sleeps while only panels are up (`loop-sleep.ts`).
 *
 * One teardown undoes all of it, and runs when the game is destroyed, so a second game (a test, a hot reload) never
 * stacks wrappers or listeners on the first.
 */
import type Phaser from "phaser";
import { appSession } from "../session.js";
import { trackAddress } from "./address-tracker.js";
import { appRouter } from "./app-router.js";
import { mayRest } from "./loop-rest.js";
import { installLoopSleep } from "./loop-sleep-wiring.js";
import type { McApp } from "./mc-app.js";
import { installSceneBridge } from "./scene-bridge.js";

/** Tests that drive scenes by calling into them make no input event; this wakes the loop for them (`e2e/helpers.ts`). */
export interface WakeHook {
  __mcWake?: () => void;
}

export function installRouting(
  game: Phaser.Game,
  ScenePlugin: typeof Phaser.Scenes.ScenePlugin,
): { readonly dispose: () => void; readonly address: () => string } {
  const router = appRouter();
  const app = document.querySelector<McApp>("mc-app");
  app?.show(router.current);
  // Every address write is recorded, so Back and the router read the live address, not an older entry's (`address-tracker.ts`).
  const tracker = trackAddress(window);
  router.follow(tracker.parts);
  const undo: (() => void)[] = [tracker.dispose, router.onChange((change) => app?.show(change.route))];

  // Set once the sleep exists; a scene operation before then has no loop to wake.
  let poke = (): void => {};
  undo.push(installSceneBridge(game, router, ScenePlugin, () => poke()));
  const sleep = installLoopSleep(
    game,
    window.location.search,
    () => mayRest(game),
    (wake) => {
      poke = wake;
      // A state change reaches a host through the store, with no input event of its own.
      const offStore = appSession().store.subscribe(wake);
      const offRouter = router.onChange(wake);
      return () => {
        poke = () => {};
        offStore();
        offRouter();
      };
    },
  );
  if (sleep) undo.push(sleep.dispose);
  if (__MC_TEST_HOOKS__) (globalThis as WakeHook).__mcWake = () => poke();

  let done = false;
  const dispose = (): void => {
    if (done) return;
    done = true;
    game.events.off("destroy", dispose);
    if (__MC_TEST_HOOKS__) delete (globalThis as WakeHook).__mcWake;
    for (const fn of undo.reverse()) fn();
  };
  game.events.once("destroy", dispose);
  return { dispose, address: tracker.live };
}
