/**
 * Issue #1112: on an iPhone the iOS app could launch with the page zoomed in a little, so the game drew about 10%
 * larger than the glass, cut off right and bottom, until a trip to Settings > Display > Render resolution. A viewport
 * meta rewritten after the page's first layout is the likely cause (as in #1085); index.html now sets it before that
 * layout, and this is the fallback: once the game shows its first screen, and again whenever the visual viewport
 * resizes or the app comes back to the front, a page that is not at its own scale, with no pinch from the player and
 * no field being typed in, is fitted to the window again and the game re-measures its parent.
 */
import type Phaser from "phaser";
import { onAppStateChange } from "./app-state.js";
import { freeGameParent } from "./game-parent.js";
import { noteRefit } from "./layout-snapshot.js";
import { focusedElement, isIosDevice, isTextEntry, resetPageScale, type NavigatorLike } from "./ios-input-zoom.js";

/** How far from 1 a page scale may be and still count as the page's own (WebKit reports 0.9999 and the like). */
const SCALE_SLOP = 0.01;
/** How long after a re-fit the resize it causes is let go, so a WebKit that won't re-fit is never asked in a loop. */
export const REFIT_COOLDOWN_MS = 1000;

/** What the decision reads. */
export interface RefitState {
  /** `visualViewport.scale`, the page's zoom. */
  readonly pageScale: number;
  /** The player pinched since the page was last at its own scale: a zoom of their own. */
  readonly pinched: boolean;
  /** A text field has focus: its zoom is `applyIosInputZoomGuard`'s to undo, when the field lets go. */
  readonly typing: boolean;
  /** Milliseconds since the last re-fit, or Infinity for none. */
  readonly sinceLastRefit: number;
}

/** Whether the page should be fitted to the window again now. */
export function needsLaunchRefit(state: RefitState): boolean {
  if (state.pinched || state.typing || state.sinceLastRefit < REFIT_COOLDOWN_MS) return false;
  return Math.abs(state.pageScale - 1) > SCALE_SLOP;
}

/** The page scale counts as the page's own again, so a pinch before it no longer holds. */
export function atOwnScale(pageScale: number): boolean {
  return Math.abs(pageScale - 1) <= SCALE_SLOP;
}

/**
 * True when Phaser's DOM container (the panels' parent) is scaled. In RESIZE mode, the only one the iOS app uses,
 * Phaser's `scale(displaySize / baseSize)` is always 1, so anything else is a stale measure and the panels draw
 * magnified, cut off right and bottom (#1112).
 */
export function domContainerScaled(transform: string): boolean {
  const match = /scale\(\s*([\d.eE+-]+)\s*(?:,\s*([\d.eE+-]+)\s*)?\)/.exec(transform);
  if (!match) return false;
  const x = Number(match[1]);
  const y = match[2] === undefined ? x : Number(match[2]);
  return Math.abs(x - 1) > SCALE_SLOP || Math.abs(y - 1) > SCALE_SLOP;
}

/**
 * Watches for a page off its own scale on iOS (see the top of this file) and fits it back; does nothing elsewhere.
 * Call once the game is created: the first check waits for its first drawn screen.
 */
export function installIosLaunchRefit(
  game: Phaser.Game,
  firstScreen: (check: () => void) => void,
  doc: Document = document,
  nav: NavigatorLike | undefined = navigator,
): void {
  if (!isIosDevice(nav)) return;
  const meta = doc.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  const view = doc.defaultView;
  if (meta === null || view === null) return;
  const pageScale = (): number => view.visualViewport?.scale ?? 1;
  // The page scale as the player last pinched, or null: their zoom only once the scale has moved since (the app's
  // web view holds maximum-scale for pinches too, so a two-finger touch there changes nothing and must not count).
  let scaleAtPinch: number | null = null;
  let lastRefit = Number.NEGATIVE_INFINITY;
  let deferred = false;
  doc.addEventListener(
    "touchstart",
    (event) => {
      if (event.touches.length > 1) scaleAtPinch = pageScale();
    },
    { capture: true, passive: true },
  );
  const remeasure = (): void => {
    game.scale.getParentBounds();
    game.scale.refresh();
  };
  const check = (cause: string): void => {
    // A size left on #game cuts the bottom off at any page scale (`game-parent.ts`, #1112).
    if (freeGameParent(game)) noteRefit(`${cause}: cleared #game's inline size`);
    const transform = game.domContainer?.style.transform ?? "";
    if (domContainerScaled(transform)) {
      noteRefit(`${cause}: dom container ${transform}`);
      remeasure();
    }
    const scale = pageScale();
    if (atOwnScale(scale)) scaleAtPinch = null;
    const now = view.performance?.now() ?? Date.now();
    const state = {
      pageScale: scale,
      pinched: scaleAtPinch !== null && Math.abs(scale - scaleAtPinch) > SCALE_SLOP,
      typing: isTextEntry(focusedElement(doc)),
      sinceLastRefit: now - lastRefit,
    };
    if (!needsLaunchRefit(state)) return;
    lastRefit = now;
    noteRefit(`${cause}: page zoom ${Math.round(scale * 1000) / 1000}`);
    // Once the meta is back, and a frame later when WebKit has laid the page out at its own scale.
    resetPageScale(meta, view, () => {
      remeasure();
      view.requestAnimationFrame(remeasure);
    });
    // The resize the re-fit causes falls in the cooldown: one more look once it ends, in case WebKit hadn't settled.
    if (!deferred) {
      deferred = true;
      view.setTimeout(() => {
        deferred = false;
        check("after a re-fit");
      }, REFIT_COOLDOWN_MS);
    }
  };
  firstScreen(() => check("first screen"));
  view.visualViewport?.addEventListener("resize", () => check("visual viewport resize"));
  view.addEventListener("orientationchange", () => check("orientationchange"));
  doc.addEventListener("visibilitychange", () => {
    if (!doc.hidden) check("visible again");
  });
  onAppStateChange((active) => {
    if (active) check("app resumed");
  });
}
