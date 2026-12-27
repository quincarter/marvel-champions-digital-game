import { html, LitElement, svg, type PropertyDeclarations } from "lit";
import { PressController } from "../../shared/press/press.controller.js";
import { ThemeStyles } from "../../shared/theme.styles.js";
import "../mc-button/mc-button.js";
import { McSearchToggleStyles } from "./mc-search-toggle.styles.js";

/**
 * # Search toggle
 * A square button with a magnifier that shows or hides a search field (a phone's roster gets the row back). On while the
 * field is shown or holds text. A tap raises `mc-press`; so does a focus stop's `click()`. A touch never moves the
 * browser's focus onto the button: the field it opens wants the caret.
 *
 * @element mc-search-toggle
 * @attr label - The accessible name, already translated.
 * @attr selected - The field is shown or filled.
 * @fires mc-press - A tap on the button (from the inner `mc-button`).
 */
export class McSearchToggle extends LitElement {
  static override styles = [ThemeStyles, McSearchToggleStyles];

  static override properties: PropertyDeclarations = {
    label: { type: String },
    selected: { type: Boolean, reflect: true },
  };

  declare label: string;
  declare selected: boolean;

  constructor() {
    super();
    this.label = "";
    this.selected = false;
    // A touch sends mouse events after the tap (at `pointerup`), and they would take the caret back out of the field
    // just opened. Cancelled here, they are never sent; the client's touch guard keeps `mousedown` itself from reaching
    // us.
    this.addEventListener("touchend", (event) => {
      if (event.cancelable) event.preventDefault();
    });
  }

  /** The shared activation path: a focus stop's `click()` (`detail` 0) presses it; a pointer press is the inner button's tap, which owns it. */
  protected readonly activation = new PressController(this, {
    onPress: () => this.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true })),
    semantics: () => ({ role: "button", pressed: this.selected }),
  });

  protected override updated(): void {
    this.setAttribute("aria-label", this.label);
  }

  override render() {
    return html`<mc-button kind="secondary" ?selected=${this.selected}></mc-button>
      <svg viewBox="0 0 44 44" aria-hidden="true">
        ${svg`<circle cx="20" cy="20" r="7" fill="none" stroke-width="2.5"></circle>
          <line x1="25" y1="25" x2="31" y2="31" stroke-width="3"></line>`}
      </svg>`;
  }
}
