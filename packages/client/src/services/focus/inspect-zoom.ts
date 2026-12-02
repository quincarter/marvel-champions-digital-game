/**
 * Hold Inspect to zoom on a routed page, the `FocusService`'s twin of the scenes' tap/hold split (`scenes/board/input.ts`,
 * `view/inspect-hold.ts`): on a page whose handlers have `onInspectZoom`, a tap of Y (E / O on the keyboard) still inspects
 * the focused stop, a hold of `ZOOM_HOLD_MS` shows its card enlarged instead (`onInspectZoom(true)`), and the release closes
 * it without inspecting. Whichever input pressed first owns the hold; a key's auto-repeat never restarts it.
 *
 * A gesture belongs to the page that took its press (`owner`) and to the physical input that pressed it (#1115 review): every
 * callback goes to that page, never to whichever page is on top by then, and only that input's own release ends it (one pad's
 * Y, or the keyboard), so another pad's release never closes or inspects it. It is dropped (a zoom showing closes, a tap never
 * inspects) as soon as its page no longer owns the input: the page left, another page took the top, something above blocked
 * it (even if it is gone again by the release), the window lost focus, its pad was unplugged or pressed its system button.
 */
import { createInspectHold, ZOOM_HOLD_MS } from "../../view/inspect-hold.js";

/** How often a gesture in flight checks that its page still owns the input. */
export const ZOOM_WATCH_MS = 16;

/** The physical input of a press: the keyboard, or one pad's button (`pad` its index, `button` its raw button index). */
export type InspectInput =
  | { readonly source: "key" }
  | { readonly source: "pad"; readonly pad?: number; readonly button?: number };

/** What the zoom reads of the page that took the press (`owner`), always at the time it reads it. */
export interface InspectZoomDeps<Owner> {
  readonly onZoom: (owner: Owner) => ((zooming: boolean) => void) | undefined;
  readonly enabled: (owner: Owner) => boolean;
  /** Whether `owner` still owns the input: registered, the page on top, nothing above it blocking it. */
  readonly owns: (owner: Owner) => boolean;
  readonly inspect: (owner: Owner) => void;
  readonly now?: () => number;
}

const sameInput = (a: InspectInput, b: InspectInput): boolean =>
  a.source === "key" ? b.source === "key" : b.source === "pad" && a.pad === b.pad && a.button === b.button;

export class InspectZoom<Owner extends object = object> {
  readonly #hold = createInspectHold();
  readonly #deps: InspectZoomDeps<Owner>;
  #timer: ReturnType<typeof setTimeout> | null = null;
  #watch: ReturnType<typeof setInterval> | null = null;
  /** The gesture in flight: the page that took it and the input that pressed it. */
  #gesture: { readonly owner: Owner; readonly input: InspectInput } | null = null;

  constructor(deps: InspectZoomDeps<Owner>) {
    this.#deps = deps;
  }

  #now(): number {
    return this.#deps.now?.() ?? performance.now();
  }

  #stopTimers(): void {
    if (this.#timer !== null) clearTimeout(this.#timer);
    if (this.#watch !== null) clearInterval(this.#watch);
    this.#timer = null;
    this.#watch = null;
  }

  /** The page the gesture in flight belongs to, or null. */
  get owner(): Owner | null {
    return this.#gesture?.owner ?? null;
  }

  /**
   * An Inspect press on `owner`'s page. True when the page splits Inspect (the release then decides tap or hold); false to
   * inspect at once.
   */
  press(input: InspectInput, owner: Owner): boolean {
    // Another input's press, or a key's auto-repeat, while a gesture is in flight is that gesture's, not a new one.
    if (this.#gesture !== null) return true;
    if (!this.#deps.onZoom(owner) || !this.#deps.enabled(owner)) return false;
    if (!this.#hold.press(input.source, this.#now())) return true;
    this.#stopTimers();
    this.#gesture = { owner, input };
    // A little past the hold's length, so the timer never reads the hold a moment early.
    this.#timer = setTimeout(() => {
      this.#timer = null;
      if (!this.check()) return;
      if (this.#hold.poll(this.#now()) === "zoom") this.#deps.onZoom(owner)?.(true);
    }, ZOOM_HOLD_MS + 5);
    // Its page losing the input meanwhile drops it, even if the page has the input back by the time of the release.
    this.#watch = setInterval(() => void this.check(), ZOOM_WATCH_MS);
    return true;
  }

  /** A release of `input`: the gesture's own release ends it (a tap inspects, a released hold closes the zoom); any other is ignored. */
  release(input: InspectInput): void {
    const gesture = this.#gesture;
    if (gesture === null || !sameInput(gesture.input, input)) return;
    if (!this.check()) return;
    const result = this.#hold.release(input.source, this.#now());
    if (result === null) return;
    this.#stopTimers();
    this.#gesture = null;
    if (result === "close") this.#deps.onZoom(gesture.owner)?.(false);
    else this.#deps.inspect(gesture.owner);
  }

  /** Drops the gesture unless its page still owns the input. Returns whether a gesture is still in flight. */
  check(): boolean {
    if (this.#gesture === null) return false;
    if (this.#deps.owns(this.#gesture.owner)) return true;
    this.cancel();
    return false;
  }

  /** Drops the gesture of `owner` (its page is leaving or being replaced), before its handlers go. */
  cancelFor(owner: Owner): void {
    if (this.#gesture?.owner === owner) this.cancel();
  }

  /** Drops the gesture pressed on pad `pad` (it was unplugged, or its system button went down). */
  cancelPad(pad: number): void {
    const input = this.#gesture?.input;
    if (input?.source === "pad" && input.pad === pad) this.cancel();
  }

  /** Something else took the input (the window lost focus, the page was blocked or left): the hold is dropped. */
  cancel(): void {
    const gesture = this.#gesture;
    this.#stopTimers();
    this.#gesture = null;
    if (this.#hold.cancel() === "close" && gesture) this.#deps.onZoom(gesture.owner)?.(false);
  }

  get zooming(): boolean {
    return this.#hold.zooming;
  }
}
