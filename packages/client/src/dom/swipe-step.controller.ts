import { cancelPressesWithin } from "@mc/ui";
import type { ReactiveController, ReactiveControllerHost } from "lit";
import type { DragAxis } from "../view/drag-axis.js";
import { swipeAxisOf, swipeStepOf } from "../view/swipe-step.js";

/** The host the controller listens on: a custom element that is in the page while it can be swiped. */
type SwipeHost = ReactiveControllerHost & HTMLElement;

export interface SwipeStepOptions {
  /** Asked at each press and at the lift: false lets the press be (nothing to step through, or the host is leaving). */
  readonly enabled: () => boolean;
  /** A sideways swipe that counted: 1 for the next item (the finger went left), -1 for the previous one. */
  readonly onStep: (direction: 1 | -1) => void;
}

/**
 * Whether a press started on something that scrolls sideways itself (a row of chips wider than the sheet): a sideways
 * swipe there scrolls it, and never steps.
 */
function onSidewaysScroller(event: PointerEvent, host: HTMLElement): boolean {
  for (const node of event.composedPath()) {
    if (node === host) return false;
    if (!(node instanceof HTMLElement)) continue;
    if (node.scrollWidth <= node.clientWidth) continue;
    const { overflowX } = getComputedStyle(node);
    if (overflowX === "auto" || overflowX === "scroll") return true;
  }
  return false;
}

/**
 * A sideways swipe of a finger or pen anywhere on the host steps to the next or previous item (#1498: the card view
 * steps through the hand it was opened from, as the arrow keys and the controller already do). The mouse keeps its
 * arrows and keys: a mouse drag selects text.
 *
 * The axis is locked once, the first time the finger leaves the tap slop (`view/swipe-step.ts`): a vertical drag is the
 * sheet's own scroll and is left alone to the end, however it drifts. Once it locks sideways every press armed inside
 * the host is disarmed (`cancelPressesWithin`), so the lift never presses the button it ends over (CLAUDE.md, "no tap on
 * finger lift"); the presses' own slop already refuses it, and this makes it certain. The host's style should allow
 * only vertical panning (`touch-action: pan-y`), so the browser hands the sideways moves here instead of cancelling them.
 */
export class SwipeStepController implements ReactiveController {
  readonly #host: SwipeHost;
  readonly #options: SwipeStepOptions;
  #press: { id: number; x: number; y: number; at: number; axis: DragAxis | null } | null = null;

  constructor(host: SwipeHost, options: SwipeStepOptions) {
    this.#host = host;
    this.#options = options;
    host.addController(this);
  }

  hostConnected(): void {
    const host = this.#host;
    host.addEventListener("pointerdown", this.#down);
    host.addEventListener("pointermove", this.#move);
    host.addEventListener("pointerup", this.#up);
    host.addEventListener("pointercancel", this.#end);
  }

  hostDisconnected(): void {
    const host = this.#host;
    this.#press = null;
    host.removeEventListener("pointerdown", this.#down);
    host.removeEventListener("pointermove", this.#move);
    host.removeEventListener("pointerup", this.#up);
    host.removeEventListener("pointercancel", this.#end);
  }

  readonly #down = (event: PointerEvent): void => {
    // A second finger (a pinch) ends the swipe: it is not one.
    if (this.#press) {
      this.#press = null;
      return;
    }
    if (event.pointerType === "mouse" || !event.isPrimary) return;
    if (!this.#options.enabled() || onSidewaysScroller(event, this.#host)) return;
    this.#press = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, axis: null };
  };

  readonly #move = (event: PointerEvent): void => {
    const press = this.#press;
    if (!press || press.id !== event.pointerId || press.axis !== null) return;
    press.axis = swipeAxisOf(event.clientX - press.x, event.clientY - press.y);
    if (press.axis === "x") cancelPressesWithin(this.#host);
  };

  readonly #up = (event: PointerEvent): void => {
    const press = this.#press;
    if (!press || press.id !== event.pointerId) return;
    this.#press = null;
    // A lift with no move event before it (a fast flick) still has its whole travel to judge.
    const axis = press.axis ?? swipeAxisOf(event.clientX - press.x, event.clientY - press.y);
    if (axis !== "x" || !this.#options.enabled()) return;
    const step = swipeStepOf(event.clientX - press.x, event.timeStamp - press.at);
    if (step !== 0) this.#options.onStep(step);
  };

  readonly #end = (event: PointerEvent): void => {
    if (this.#press?.id === event.pointerId) this.#press = null;
  };
}
