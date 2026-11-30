/**
 * Starts routing for the game `main.ts` made: the shell follows the router, scene starts and routes follow each other
 * (`scene-bridge.ts`), and the loop sleeps while only panels are up (`loop-sleep.ts`).
 *
 * One teardown undoes all of it, and runs when the game is destroyed, so a second game (a test, a hot reload) never
 * stacks wrappers or listeners on the first.
 */
import type Phaser from "phaser";
import { onRoomState } from "../platform/room.js";
import { SCENES } from "../scenes/keys.js";
import { appSession } from "../session.js";
import { setSceneLeaver } from "../services/screen-host.js";
import { goToScreen, setScreenChangeHook } from "../ui/transitions.js";
import { trackAddress } from "./address-tracker.js";
import { appRouter } from "./app-router.js";
import { installPageServices } from "../services/install-services.js";
import { mayRest, setPageRouteUp } from "./loop-rest.js";
import { installLoopSleep } from "./loop-sleep-wiring.js";
import type { McApp } from "./mc-app.js";
import { installSceneBridge, type SceneClasses } from "./scene-bridge.js";

/** Tests that drive scenes by calling into them make no input event; this wakes the loop for them (`e2e/helpers.ts`). */
/** The music scene's one loop-driven deadline (`audio/music-controller.ts`). */
interface MusicEnd {
  msUntilTrackEnd?(): number | null;
}

export interface WakeHook {
  __mcWake?: () => void;
}

export function installRouting(
  game: Phaser.Game,
  classes: SceneClasses,
): { readonly dispose: () => void; readonly address: () => string } {
  const router = appRouter();
  const app = document.querySelector<McApp>("mc-app");
  app?.show(router.current, router.pageData);
  // Every address write is recorded, so Back and the router read the live address, not an older entry's (`address-tracker.ts`).
  const tracker = trackAddress(window);
  router.follow(tracker.parts);
  const undo: (() => void)[] = [
    tracker.dispose,
    router.onChange((change) => {
      app?.show(change.route, router.pageData);
      setPageRouteUp(app?.hasPage(change.route) === true && change.route.kind === "panel");
    }),
    () => setPageRouteUp(false),
  ];
  setSceneLeaver(goToScreen);
  // The Lit-side services the routed pages use: focus (stops, ring, keyboard, pad, Back) and the card hover popover.
  if (app) undo.push(installPageServices(app).dispose);

  // Set once the sleep exists; a scene operation before then has no loop to wake.
  let poke = (): void => {};
  undo.push(installSceneBridge(game, router, classes, () => poke()));
  const sleep = installLoopSleep(
    game,
    window.location.search,
    () => mayRest(game),
    () => (game.scene.getScene(SCENES.music) as MusicEnd | null)?.msUntilTrackEnd?.() ?? null,
    (wake) => {
      poke = wake;
      // A state change reaches a host through the store, with no input event of its own.
      const offStore = appSession().store.subscribe(wake);
      const offRouter = router.onChange(wake);
      // The room's lobby, seats and activity arrive from a socket, with no input event of their own.
      const offRoom = onRoomState(wake);
      // A screen change with no input behind it (a timer, a finished fetch) still needs the loop for its fade.
      const offScreen = setScreenChangeHook(wake);
      return () => {
        poke = () => {};
        offStore();
        offRouter();
        offRoom();
        offScreen();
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
