/**
 * Hold Inspect to zoom on a routed page, the `FocusService`'s twin of the scenes' tap/hold split (`scenes/board/input.ts`,
 * `view/inspect-hold.ts`): on a page whose handlers have `onInspectZoom`, a tap of Y (E / O on the keyboard) still inspects
 * the focused stop, a hold of `ZOOM_HOLD_MS` shows its card enlarged instead (`onInspectZoom(true)`), and the release closes
 * it without inspecting. Whichever input pressed first owns the hold; a key's auto-repeat never restarts it. A page that is
 * blocked mid-hold, or the window losing focus, drops it.
 */
import { createInspectHold, ZOOM_HOLD_MS, type InspectSource } from "../../view/inspect-hold.js";

/** What the zoom reads of the page now: its handlers' split, whether it is blocked, and the focused stop's Inspect. */
export interface InspectZoomDeps {
  readonly onZoom: () => ((zooming: boolean) => void) | undefined;
  readonly enabled: () => boolean;
  readonly blocked: () => boolean;
  readonly inspect: () => void;
  readonly now?: () => number;
}

export class InspectZoom {
  readonly #hold = createInspectHold();
  readonly #deps: InspectZoomDeps;
  #timer: ReturnType<typeof setTimeout> | null = null;

  constructor(deps: InspectZoomDeps) {
    this.#deps = deps;
  }

  #now(): number {
    return this.#deps.now?.() ?? performance.now();
  }

  #stopTimer(): void {
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = null;
  }

  /** An Inspect press. True when the page splits Inspect (the release then decides tap or hold); false to inspect at once. */
  press(source: InspectSource): boolean {
    if (!this.#deps.onZoom() || !this.#deps.enabled()) return false;
    if (!this.#hold.press(source, this.#now())) return true;
    this.#stopTimer();
    // A little past the hold's length, so the timer never reads the hold a moment early.
    this.#timer = setTimeout(() => {
      this.#timer = null;
      if (this.#deps.blocked()) return this.cancel();
      if (this.#hold.poll(this.#now()) === "zoom") this.#deps.onZoom()?.(true);
    }, ZOOM_HOLD_MS + 5);
    return true;
  }

  /** An Inspect release: a tap inspects (unless the page is blocked now), a released hold closes the zoom. */
  release(source: InspectSource): void {
    const result = this.#hold.release(source, this.#now());
    if (result !== null) this.#stopTimer();
    if (result === "close") this.#deps.onZoom()?.(false);
    else if (result === "inspect" && !this.#deps.blocked()) this.#deps.inspect();
  }

  /** Something else took the input (the window lost focus, the page was blocked): the hold is dropped. */
  cancel(): void {
    this.#stopTimer();
    if (this.#hold.cancel() === "close") this.#deps.onZoom()?.(false);
  }

  get zooming(): boolean {
    return this.#hold.zooming;
  }
}
