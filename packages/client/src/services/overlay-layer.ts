/**
 * The shared overlay layer: what every overlay over a routed page has in common, once. An overlay draws its own box and scrim
 * in the DOM (`scenes/overlay/overlay-scene.ts`, `mc-dialog`), over the page in `#mc-outlet`; this is the page's side of it. While
 * any overlay is up the page is `inert` (no focus, no press, hidden from assistive technology: the scrim shows it dimmed, and it
 * takes nothing under it), and when the last one closes the page is live again and focus returns to the control that had it
 * when the first opened (as `dom/modal-controller.ts` does for one dialog), if that control is still in the page.
 *
 * Which scenes are overlays is a pure rule (`overlayUp`): a running scene that is not the committed screen, no chrome and no always-on music or
 * loader. A canvas overlay (`router/canvas-overlays.ts`) is not counted here: it hides the page instead.
 */
import { CHROME_SCENES, SCENES } from "../scenes/keys.js";
import { CANVAS_OVERLAYS } from "../router/canvas-overlays.js";
import { routeForScene } from "../router/routes.js";
import { composedContains, deepActiveElement } from "../dom/element-stops.js";

const ALWAYS: ReadonlySet<string> = new Set([SCENES.boot, SCENES.music]);

/** Pop-ups that leave the screen under them pressable (the top row's own pop-ups: a second tap on a button closes it). */
const NON_MODAL: ReadonlySet<string> = new Set([SCENES.languagePopup, SCENES.musicPlayer, SCENES.reportIssue]);

/**
 * Whether a modal DOM overlay is up among the running scenes' keys. `screenKey` is the scene key of the committed screen
 * (`router.current.scene`): a route-bearing scene is the screen only when it is that one, so a routed scene launched over a
 * page (Your stats over Settings over Title, the aspect lesson) counts as an overlay. With a Lit page as the screen no scene
 * draws it, so every running route-bearing scene is an overlay.
 */
export function overlayUp(runningKeys: readonly string[], screenKey: string | undefined): boolean {
  return runningKeys.some((key) => {
    if (ALWAYS.has(key) || NON_MODAL.has(key) || CHROME_SCENES.has(key)) return false;
    // A routed scene launched over the screen is an overlay even when it draws on the canvas (the aspect lesson over the
    // deck builder): the hidden page stays inert under it, and focus goes back to its opener when it closes.
    if (routeForScene(key) !== undefined) return key !== screenKey;
    return !CANVAS_OVERLAYS.has(key);
  });
}

export interface OverlayLayer {
  /** Called as a scene operation is asked for (a launch is queued, not yet up): remembers the control that has focus now. */
  capture(): void;
  /** Reads the running scenes and updates the page; called on each scene operation and on a timer. */
  sync(): void;
  dispose(): void;
}

/** Fired on the window when the page is live again after an overlay closed: a routed page reads its focus stops again. */
export const PAGE_LIVE_EVENT = "mc-page-live";

/**
 * Whether a routed page is held under something now, so it reads no focus stops (none of its controls takes focus): a DOM
 * overlay makes it inert, and a canvas overlay hides it (`mc-app[data-canvas="overlay"]`). It reads them again on
 * `PAGE_LIVE_EVENT`, which both fire when they let go.
 */
export const pageHeld = (page: Element): boolean =>
  page.closest("[inert]") !== null || page.closest('[data-canvas="overlay"]') !== null;

/** `outlet` is the page's container; `running` lists the running scenes' keys. */
export function installOverlayLayer(
  outlet: HTMLElement,
  running: () => readonly string[],
  /** The committed screen's scene key (`router.current.scene`). */
  screen: () => string | undefined = () => undefined,
): OverlayLayer {
  let opener: HTMLElement | null = null;
  let up = false;
  /**
   * The control that has focus while no overlay is up: it is the opener of whichever overlay comes next. Read through
   * every shadow root, so a button inside a Lit page is the opener, not the custom element that hosts it (focusing that
   * host would not put focus back on the button).
   */
  const capture = (): void => {
    if (up) return;
    const active = deepActiveElement();
    if (active instanceof HTMLElement && composedContains(outlet, active)) opener = active;
  };
  const sync = (): void => {
    const now = overlayUp(running(), screen());
    if (now === up) return;
    up = now;
    if (now) {
      outlet.toggleAttribute("inert", true);
    } else {
      outlet.toggleAttribute("inert", false);
      // A page that drew while it was inert read no stops (an inert control is not focusable): it reads them again now.
      window.dispatchEvent(new Event(PAGE_LIVE_EVENT));
      const back = opener;
      opener = null;
      if (back?.isConnected && composedContains(outlet, back)) back.focus({ preventScroll: true });
    }
  };
  return {
    capture,
    sync,
    dispose: () => {
      outlet.toggleAttribute("inert", false);
      up = false;
      opener = null;
    },
  };
}
