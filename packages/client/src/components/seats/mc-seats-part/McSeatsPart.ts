import { McPress } from "@mc/ui";
import { html, type PropertyDeclarations } from "lit";
import { McSeatsPartStyles } from "./mc-seats-part.styles.js";

/**
 * # Seats part
 * A tap target around one control of Take your seats that has a look of its own (a tile, a seat's clear mark, a footer
 * button). It adds no box: the control inside keeps its `data-stop` and its styling, and a tap on it (never the lift that
 * ends a swipe) or the route's `click()` raises `mc-pressed` with `action`, which the section's `FeatureRelay` turns into
 * the screen's one `mc-seats` event.
 *
 * @element mc-seats-part
 * @prop action - What a press raises (a `SeatsEvent`, or whatever the owning section reads itself).
 * @fires mc-pressed - `PressDetail`.
 */
export class McSeatsPart extends McPress {
  static override styles = [McSeatsPartStyles];

  /** The stop lives on the control inside: this wrapper never carries a `data-stop` of its own. */
  static override properties: PropertyDeclarations = {
    ...McPress.properties,
    stop: { type: String, attribute: false },
  };

  readonly #onClick = (event: Event): void => {
    // The route's `click()` on the control inside (Enter or A, no pointer behind it); a pointer tap is the base's.
    if (event.target !== this && (event as MouseEvent).detail === 0) this.press();
  };

  override connectedCallback(): void {
    // The control inside is the button: this wrapper is not a second one for a screen reader or for Tab.
    if (!this.hasAttribute("role")) this.setAttribute("role", "presentation");
    super.connectedCallback();
    this.removeAttribute("tabindex");
    this.addEventListener("click", this.#onClick);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.removeEventListener("click", this.#onClick);
  }

  override render() {
    return html`<slot></slot>`;
  }
}
