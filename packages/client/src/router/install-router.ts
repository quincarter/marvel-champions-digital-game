/**
 * Starts routing for the game `main.ts` made: the shell follows the router, scene starts and routes follow each other
 * (`scene-bridge.ts`), and the loop sleeps while only panels are up (`loop-sleep.ts`).
 *
 * One teardown undoes all of it, and runs when the game is destroyed, so a second game (a test, a hot reload) never
 * stacks wrappers or listeners on the first.
 */
import { html } from "lit";
import type Phaser from "phaser";
import "../views/aftermath/mc-aftermath-route/mc-aftermath-route.js";
import "../views/balanced/mc-balanced-route/mc-balanced-route.js";
import "../views/briefing/mc-briefing-route/mc-briefing-route.js";
import "../views/campaign-status/mc-deck-edit-route/mc-deck-edit-route.js";
import "../views/cover/mc-cover-route/mc-cover-route.js";
import "../views/deck-builder/mc-deck-builder-route/mc-deck-builder-route.js";
import "../views/decks/mc-decks-route/mc-decks-route.js";
import "../views/dossier/mc-dossier-route/mc-dossier-route.js";
import "../views/extras/mc-extras-route/mc-extras-route.js";
import "../views/finale/mc-finale-route/mc-finale-route.js";
import "../views/frozen-deck/mc-frozen-deck-route/mc-frozen-deck-route.js";
import "../views/how-to-play/mc-how-to-play-route/mc-how-to-play-route.js";
import "../views/issue/mc-issue-route/mc-issue-route.js";
import "../views/market/mc-market-route/mc-market-route.js";
import "../views/mod-store/mc-mod-store-route/mc-mod-store-route.js";
import "../views/online/mc-online-route/mc-online-route.js";
import "../views/past-games/mc-past-games-route/mc-past-games-route.js";
import "../views/player-stats/mc-player-stats-route/mc-player-stats-route.js";
import "../views/rewind/mc-rewind-route/mc-rewind-route.js";
import "../views/room-deck-picker/mc-room-deck-picker-route/mc-room-deck-picker-route.js";
import "../views/campaign-between/mc-campaign-between-route/mc-campaign-between-route.js";
import "../views/room-lobby/mc-room-lobby-route/mc-room-lobby-route.js";
import "../views/roster/mc-roster-route/mc-roster-route.js";
import "../views/run/mc-run-route/mc-run-route.js";
import "../views/saga/mc-saga-route/mc-saga-route.js";
import "../views/scenario-select/mc-scenario-select-route/mc-scenario-select-route.js";
import "../views/seats/mc-seats-route/mc-seats-route.js";
import "../views/table-setup/mc-table-setup-route/mc-table-setup-route.js";
import "../views/title/mc-title-route/mc-title-route.js";
import "../views/trophy-room/mc-trophy-room-route/mc-trophy-room-route.js";
import "../views/unlock-splash/mc-unlock-splash-route/mc-unlock-splash-route.js";
import "../views/account/mc-account-route/mc-account-route.js";
import { onRoomState } from "../platform/room.js";
import { SCENES } from "../scenes/keys.js";
import { appSession } from "../session.js";
import { setOverlayHost } from "../services/overlays.js";
import { setSceneLeaver } from "../services/screen-host.js";
import { requestScreen, setScreenChangeHook } from "../ui/transitions.js";
import { trackAddress } from "./address-tracker.js";
import { appRouter } from "./app-router.js";
import { installOverlayLayer, overlayUp } from "../services/overlay-layer.js";
import { canvasHidden } from "../dom/canvas-hidden.js";
import { uiLayer } from "../dom/ui-layer.js";
import { onSceneLifecycle } from "../services/scene-lifecycle.js";
import { installPageServices } from "../services/install-services.js";
import { canvasStateFor, pageCanvasFor } from "./canvas-overlays.js";
import { mayRest, setPageRouteUp } from "./loop-rest.js";
import { installLoopSleep } from "./loop-sleep-wiring.js";
import { setLoopWake } from "./loop-wake.js";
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
  // Every address write is recorded, so Back and the router read the live address, not an older entry's (`address-tracker.ts`).
  const tracker = trackAddress(window);
  router.follow(tracker.parts);
  const undo: (() => void)[] = [
    tracker.dispose,
    // The shell shows each committed route as its visit, with the hand-off data of a page opened (`mc-app.ts`).
    app?.follow(router) ?? (() => {}),
    router.onChange(() => syncCanvas()),
    () => setPageRouteUp(false),
  ];
  // On a routed page the canvas is hidden, unless an overlay that draws on it is up (then it shows, and the page hides), or
  // the page's own scene is not up: a screen that is no route (Boot's link screens, Game over started alone) is on the
  // canvas then, and the page is not drawn (`pageCanvasFor`).
  const syncCanvas = (): void => {
    const route = router.current;
    if (!app || route.kind !== "panel" || !app.hasPage(route)) return setPageRouteUp(false);
    const host = (game.scene.getScene(route.scene) as Phaser.Scene | null)?.sys.settings.status;
    const state = pageCanvasFor(
      host,
      game.scene.getScenes(true).map((scene) => scene.sys.settings.key),
      route.scene,
    );
    app.setCanvas(state);
    setPageRouteUp(state === "hidden");
  };
  // Every DOM overlay over a page shares the page's side of it: the page is inert under them, and focus returns after.
  const overlays = document.getElementById("mc-outlet")
    ? installOverlayLayer(
        document.getElementById("mc-outlet")!,
        () => game.scene.getScenes(true).map((scene) => scene.sys.settings.key),
        () => router.current.scene,
      )
    : null;
  undo.push(() => overlays?.dispose());
  // Kept in step by the scenes' own lifecycle, not by polling: the canvas and the overlay layer follow what is really up.
  undo.push(
    onSceneLifecycle(() => {
      syncCanvas();
      overlays?.sync();
    }),
  );
  setSceneLeaver((scene, key, data) => requestScreen(scene, key, data));
  // Settings and the top row's pop-ups open through one service, launched over whatever is up (`services/overlays.ts`).
  setOverlayHost({
    isActive: (key) => game.scene.isActive(key),
    launch: (key, data) =>
      void (game.scene.getScene(SCENES.music) ?? game.scene.getScenes(true)[0])?.scene.launch(key, data),
    stop: (key) => void game.scene.stop(key),
  });
  undo.push(() => setOverlayHost(null));
  if (app)
    app.pages = new Map([
      ["title", () => html`<mc-title-route></mc-title-route>`],
      ["decks", () => html`<mc-decks-route></mc-decks-route>`],
      ["deck-builder", () => html`<mc-deck-builder-route></mc-deck-builder-route>`],
      ["online", () => html`<mc-online-route></mc-online-route>`],
      ["room-lobby", () => html`<mc-room-lobby-route></mc-room-lobby-route>`],
      ["room-decks", () => html`<mc-room-deck-picker-route></mc-room-deck-picker-route>`],
      ["room-between", () => html`<mc-campaign-between-route></mc-campaign-between-route>`],
      ["scenario", () => html`<mc-scenario-select-route></mc-scenario-select-route>`],
      ["seats", () => html`<mc-seats-route></mc-seats-route>`],
      ["setup", () => html`<mc-table-setup-route></mc-table-setup-route>`],
      ["trophies", () => html`<mc-trophy-room-route></mc-trophy-room-route>`],
      ["account", () => html`<mc-account-route></mc-account-route>`],
      ["games", () => html`<mc-past-games-route></mc-past-games-route>`],
      ["mods", () => html`<mc-mod-store-route></mc-mod-store-route>`],
      ["stats", () => html`<mc-player-stats-route></mc-player-stats-route>`],
      ["extras", () => html`<mc-extras-route></mc-extras-route>`],
      // Its element is defined when its scene's chunk loads (`scenes/media-setup.ts`), so the web build never carries it.
      ["media-setup", () => html`<mc-media-setup-route></mc-media-setup-route>`],
      ["guide-play", () => html`<mc-how-to-play-route></mc-how-to-play-route>`],
      ["campaign", () => html`<mc-saga-route></mc-saga-route>`],
      ["campaign-roster", () => html`<mc-roster-route></mc-roster-route>`],
      ["campaign-briefing", () => html`<mc-briefing-route></mc-briefing-route>`],
      ["campaign-aftermath", () => html`<mc-aftermath-route></mc-aftermath-route>`],
      ["campaign-cover", () => html`<mc-cover-route></mc-cover-route>`],
      ["campaign-balanced", () => html`<mc-balanced-route></mc-balanced-route>`],
      ["campaign-market", () => html`<mc-market-route></mc-market-route>`],
      ["campaign-run", () => html`<mc-run-route></mc-run-route>`],
      ["campaign-rewind", () => html`<mc-rewind-route></mc-rewind-route>`],
      ["campaign-dossier", () => html`<mc-dossier-route></mc-dossier-route>`],
      ["campaign-finale", () => html`<mc-finale-route></mc-finale-route>`],
      ["campaign-unlocks", () => html`<mc-unlock-splash-route></mc-unlock-splash-route>`],
      ["campaign-frozen-deck", () => html`<mc-frozen-deck-route></mc-frozen-deck-route>`],
      ["campaign-deck", () => html`<mc-deck-edit-route></mc-deck-edit-route>`],
      ["campaign-issue", () => html`<mc-issue-route></mc-issue-route>`],
    ]);
  // The shell showed the router's route as it followed it, before any scene was up: Boot is the screen until one starts.
  syncCanvas();
  // The Lit-side services the routed pages use: focus (stops, ring, keyboard, pad, Back) and the card hover popover.
  // A modal overlay or a canvas overlay owns the pointer: no card popover opens under it.
  if (app)
    undo.push(
      installPageServices(
        app,
        window,
        () => {
          const keys = game.scene.getScenes(true).map((scene) => scene.sys.settings.key);
          return !overlayUp(keys, router.current.scene) && canvasStateFor(keys, router.current.scene) === "hidden";
        },
        // An overlay over a routed page (Rules, Inspect, a sheet) shows its card popover in the DOM: the canvas is hidden.
        { layer: uiLayer(game), allowed: () => canvasHidden() },
      ).dispose,
    );

  // Set once the sleep exists; a scene operation before then has no loop to wake.
  let poke = (): void => {};
  undo.push(
    installSceneBridge(game, router, classes, () => {
      poke();
      // A launch is asked for before it happens: the control with focus now is the one to give focus back to.
      overlays?.capture();
    }),
  );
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
      // A popup that queues itself after an async read (the achievement popup) wakes it too.
      const offWake = setLoopWake(wake);
      return () => {
        poke = () => {};
        offStore();
        offRouter();
        offRoom();
        offScreen();
        offWake();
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
