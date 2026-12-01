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
]);

/** The canvas state a routed page is in: hidden (the page is the screen), or shown with the page hidden under a canvas overlay. */
export function canvasStateFor(runningKeys: readonly string[]): "hidden" | "overlay" {
  return runningKeys.some((key) => CANVAS_OVERLAYS.has(key)) ? "overlay" : "hidden";
}
