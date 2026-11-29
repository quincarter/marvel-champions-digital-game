/**
 * Starts routing for the game `main.ts` made: the shell follows the router, scene starts and routes follow each other
 * (`scene-bridge.ts`), and the loop sleeps while only panels are up (`loop-sleep.ts`).
 */
import type Phaser from "phaser";
import { appSession } from "../session.js";
import { appRouter } from "./app-router.js";
import { installLoopSleep } from "./loop-sleep-wiring.js";
import type { McApp } from "./mc-app.js";
import { installSceneBridge } from "./scene-bridge.js";

export function installRouting(game: Phaser.Game, ScenePlugin: typeof Phaser.Scenes.ScenePlugin): void {
  const router = appRouter();
  const app = document.querySelector<McApp>("mc-app");
  app?.show(router.current);
  router.onChange((change) => app?.show(change.route));

  // Set once the sleep exists; a scene operation before then has no loop to wake.
  let poke = (): void => {};
  installSceneBridge(game, router, ScenePlugin, () => poke());
  installLoopSleep(game, window.location.search, __MC_TEST_HOOKS__, (wake) => {
    poke = wake;
    router.onChange(wake);
    // A state change reaches a host through the store, with no input event of its own.
    appSession().store.subscribe(wake);
  });
}
