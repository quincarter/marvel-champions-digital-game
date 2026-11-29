import type { ReactiveController, ReactiveControllerHost } from "lit";

export interface AnchoredPlateOptions {
  /** The plate being placed (null until it renders). */
  readonly plate: () => Element | null;
  /** The element the plate points at (null: no anchor). */
  readonly anchor: () => Element | null;
  /** Measures and places the plate: called after each update and whenever the geometry changes. Must be idempotent. */
  readonly measure: () => void;
}

/** Whether two plain placement values (numbers, strings, booleans, nested objects) are equal, field by field. */
export function samePlacement(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((key) => samePlacement((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]));
}

/**
 * The one lifecycle of an anchored plate (`mc-term-tip`, `mc-tip-plate`): it measures after every update and again when
 * the window resizes, any scrollable ancestor scrolls (a capturing listener sees nested scrolling), or the geometry the
 * placement depends on changes with no window event at all (a font or picture loading, text reflowing, the anchor
 * resizing or moving with its parent): a `ResizeObserver` on the host, the anchor and the plate. It follows the anchor
 * when it is replaced, and everything is released when the host disconnects and set up again when it is re-attached.
 *
 * What the controller does not decide is where the plate goes: the component's `measure()` does, in the coordinates it
 * names (`mc-term-tip` in the viewport, `mc-tip-plate` in its own box), and compares with `samePlacement` before it writes
 * the plate's style (never reactive state, which would cost a second render). The dismissal policy is the component's too (`mc-term-tip` has no backdrop: the text that holds it closes it;
 * `mc-tip-plate` covers the screen so a tap elsewhere closes it).
 */
export class AnchoredPlateController implements ReactiveController {
  readonly #host: ReactiveControllerHost & HTMLElement;
  readonly #options: AnchoredPlateOptions;
  #observer: ResizeObserver | null = null;
  #watched = new Set<Element>();
  #frame = 0;
  readonly #relayout = (): void => this.#options.measure();

  constructor(host: ReactiveControllerHost & HTMLElement, options: AnchoredPlateOptions) {
    this.#host = host;
    this.#options = options;
    host.addController(this);
  }

  /** The anchor's box now, or null when there is no anchor or it has left the page (the plate has nothing to point at). */
  anchorRect(): DOMRect | null {
    const anchor = this.#options.anchor();
    return anchor?.isConnected ? anchor.getBoundingClientRect() : null;
  }

  hostConnected(): void {
    window.addEventListener("resize", this.#relayout);
    window.addEventListener("scroll", this.#relayout, true);
    if (this.#host.isConnected && typeof ResizeObserver !== "undefined") {
      // Delivered after layout: measure a frame later, never inside the observer's delivery (placing the plate changes
      // layout, which is the "ResizeObserver loop completed with undelivered notifications" error).
      this.#observer = new ResizeObserver(() => {
        cancelAnimationFrame(this.#frame);
        this.#frame = requestAnimationFrame(() => {
          if (this.#host.isConnected) this.#options.measure();
        });
      });
      this.#watch();
    }
  }

  hostUpdated(): void {
    this.#watch();
    this.#options.measure();
  }

  hostDisconnected(): void {
    window.removeEventListener("resize", this.#relayout);
    window.removeEventListener("scroll", this.#relayout, true);
    cancelAnimationFrame(this.#frame);
    this.#observer?.disconnect();
    this.#observer = null;
    this.#watched = new Set();
  }

  /** Observes the host, the anchor and the plate as they are now (the anchor may have been replaced). */
  #watch(): void {
    const observer = this.#observer;
    if (!observer) return;
    const wanted = new Set<Element>([this.#host]);
    const anchor = this.#options.anchor();
    if (anchor) wanted.add(anchor);
    const plate = this.#options.plate();
    if (plate) wanted.add(plate);
    for (const element of this.#watched) if (!wanted.has(element)) observer.unobserve(element);
    for (const element of wanted) if (!this.#watched.has(element)) observer.observe(element);
    this.#watched = wanted;
  }
}
