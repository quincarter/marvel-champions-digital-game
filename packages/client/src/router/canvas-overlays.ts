/**
 * The overlays that still draw on the canvas (Phaser widgets rather than a DOM panel with its own scrim). A DOM overlay
 * (Settings, the language, music and report pop-ups, ...) draws over a routed page in the DOM and dims it with its own
 * scrim; one of these has only the canvas to draw on, so while it is up over a routed page the canvas is shown and the page
 * is hidden (`mc-app`'s `data-canvas="overlay"`). Each leaves this list when it moves into the DOM.
 */
import { SCENES } from "../scenes/keys.js";

export const CANVAS_OVERLAYS: ReadonlySet<string> = new Set([
  SCENES.gamesList,
  SCENES.steamUpdate,
  SCENES.syncData,
  // A screen scene launched over a routed page (the deck builder's "Aspects" tip link): it draws on the canvas.
  SCENES.aspectLesson,
  // Set up the table's "cards in this set" sheet (`scenes/set-cards.ts`), a Phaser scene.
  SCENES.setCards,
  // Device sync's "Which copy do you want to keep?" (`scenes/sync-conflict.ts`), raised over the Title once a game is left.
  SCENES.syncConflict,
  // The Extras viewer (`scenes/extras-viewer.ts`): its panel is in the DOM, but its scrim and press shield draw on the canvas.
  SCENES.extrasViewer,
]);

/**
 * Screens that are a routed page of their own but draw on the canvas when launched as an overlay: Your stats over Settings
 * mounts its page in the panel layer with its wallpaper and card popover in the canvas (`scenes/player-stats/overlay.ts`).
 * Over a routed page the canvas then shows, as for any canvas overlay; as the screen itself it is the page, not an overlay.
 */
const CANVAS_WHEN_LAUNCHED: ReadonlySet<string> = new Set([SCENES.playerStats]);

/** Whether the running scene `key` draws on the canvas over the screen whose scene is `screenKey`. */
const drawsOverPage = (key: string, screenKey: string | undefined): boolean =>
  CANVAS_OVERLAYS.has(key) || (key !== screenKey && CANVAS_WHEN_LAUNCHED.has(key));

/**
 * The canvas state a routed page is in: hidden (the page is the screen), or shown with the page hidden under a canvas
 * overlay. `screenKey` is the committed screen's scene key (`router.current.scene`).
 */
export function canvasStateFor(runningKeys: readonly string[], screenKey: string | undefined): "hidden" | "overlay" {
  return runningKeys.some((key) => drawsOverPage(key, screenKey)) ? "overlay" : "hidden";
}

/**
 * What the shell shows for the current route: its page with the canvas hidden, its page hidden under a canvas overlay, or
 * the canvas alone (`shown`: no page drawn, exactly as before the route had one).
 */
export type PageCanvas = "hidden" | "overlay" | "shown";

/** Phaser's scene statuses from START (2) to PAUSED (6): started (or starting) and not asleep, shut down or destroyed. */
const HOST_UP_FROM = 2;
const HOST_UP_TO = 6;

/**
 * The canvas state for a route with a Lit page whose host scene has status `hostStatus` (undefined when it is not in the
 * game). The page is the screen only while that scene is really up: the router's current route is the last one committed,
 * and a screen drawn by a scene that is no route leaves it as it was. Boot draws a link's loading screen (a replay, a
 * room's join) before any route has committed, so the current route is still the Title it starts on; a dev jump launches
 * an overlay from Boot; a test stops every scene and starts Game over. Hiding the canvas then left a black screen that took
 * no press. While the host is not up, the canvas is the screen, as it was when the Title was a Phaser scene.
 */
export function pageCanvasFor(
  hostStatus: number | undefined,
  runningKeys: readonly string[],
  screenKey: string | undefined,
): PageCanvas {
  if (hostStatus === undefined || hostStatus < HOST_UP_FROM || hostStatus > HOST_UP_TO) return "shown";
  return canvasStateFor(runningKeys, screenKey);
}
