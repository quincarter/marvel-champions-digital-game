import { onTap } from "@mc/ui/tap";
import { LitElement, type PropertyValues } from "lit";
import { FeatureRelay, type FeatureDetail, type FeatureRelayOptions } from "./feature-relay.js";

/**
 * The one base of a screen's elements: a way to speak to the scene (`emit` raises the screen's typed event, e.g.
 * `mc-pause`), one place that wraps the tap rule, and, where the screen asks for it, the one `FeatureRelay` that turns the
 * generic controls' `mc-pressed` into that event. A screen's own base only says which event it is:
 *
 * ```ts
 * export abstract class PauseElement extends FeatureElement<PauseEventDetail> {
 *   static override featureEvent = PAUSE_EVENT;
 *   static override pressRelay = { keepUnknown: true };
 * }
 * ```
 *
 * A part marked `data-action` is pressed through `onTap` (the lift that ends a swipe is not a press), and Enter on a
 * focused stop is the part's `click()` with no pointer (`detail` 0): both run `act(action, part)`. Presses on `mc-button`,
 * `mc-chip` and other `McPress` controls already answer the route's `click()` and need none of this.
 */
export abstract class FeatureElement<D extends FeatureDetail> extends LitElement {
  /** The screen's one event name (`mc-pause`), which the panel region guards. */
  static featureEvent = "";
  /** Set to relay the generic controls' `mc-pressed` into the screen's event on every element of the screen. */
  static pressRelay: FeatureRelayOptions<FeatureDetail> | null = null;

  readonly #bound = new WeakSet<Element>();

  constructor() {
    super();
    const screen = this.constructor as typeof FeatureElement;
    // The one place a name is not checked against the registry: a screen's base names it as a static.
    if (screen.pressRelay) new FeatureRelay<FeatureDetail>(this, screen.featureEvent as never, screen.pressRelay);
  }

  /** What a press on the part named `action` does (only elements with a `data-action` part override it). */
  protected act(_action: string, _part: HTMLElement): void {}

  /** Raises the screen's event with `detail`. */
  protected emit(detail: D): void {
    const name = (this.constructor as typeof FeatureElement).featureEvent;
    this.dispatchEvent(new CustomEvent<D>(name, { detail, bubbles: true, composed: true }));
  }

  /** Tells the scene the focus stops may have changed (it reads them again a frame later). */
  protected emitRendered(): void {
    const name = (this.constructor as typeof FeatureElement).featureEvent;
    this.dispatchEvent(new CustomEvent(`${name}-rendered`, { bubbles: true, composed: true }));
  }

  /**
   * Makes `part` a tap target: a pointer tap (never the lift that ends a swipe) and the route's `click()` (no pointer
   * behind it, `detail` 0) both run `press`. Bound once per part.
   */
  protected tapPart(part: Element, press: () => void): void {
    if (this.#bound.has(part)) return;
    this.#bound.add(part);
    onTap(part as HTMLElement, press);
    part.addEventListener("click", (event) => {
      if ((event as MouseEvent).detail === 0) press();
    });
  }

  protected override updated(_changed?: PropertyValues): void {
    for (const part of this.renderRoot.querySelectorAll<HTMLElement>("[data-action]")) {
      this.tapPart(part, () => this.act(part.dataset.action ?? "", part));
    }
  }
}
