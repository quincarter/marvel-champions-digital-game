import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import "../mc-button/mc-button.js";
import type { McButton } from "../mc-button/McButton.js";
import "../controls/mc-glyph-hint/mc-glyph-hint.js";
import { glyphLabelShift } from "../controls/mc-glyph-hint/mc-glyph-hint.types.js";
import { ThemeStyles } from "../../shared/theme.styles.js";
import { McPopupButtonStyles } from "./mc-popup-button.styles.js";
import type { ControlGlyph, PopupButton } from "../../shared/popup.types.js";

/** An inside glyph's own place from the edge, and a gap to the word. */
const GLYPH_ROOM = 8;

/**
 * # Popup button
 * A pop-up's button: an `mc-button` that reports its press as `mc-activate`, with the key or pad glyph hung on it while
 * a keyboard or pad is the input in use. The inner button carries `data-stop` (the focus route's key).
 *
 * @element mc-popup-button
 * @attr display - A Bangers label.
 * @attr wrap - A label that takes a second line, beside an inside glyph rather than under it.
 * @cssprop --popup-button-size - The label size (12px).
 * @fires mc-activate - `detail.key`: the button was pressed.
 */
export class McPopupButton extends LitElement {
  static override styles = [ThemeStyles, McPopupButtonStyles];

  static override properties: PropertyDeclarations = {
    button: { attribute: false },
    glyph: { attribute: false },
    display: { type: Boolean },
    wrap: { type: Boolean },
  };

  declare button: PopupButton | null;
  declare glyph: ControlGlyph | null;
  declare display: boolean;
  declare wrap: boolean;

  constructor() {
    super();
    this.button = null;
    this.glyph = null;
    this.display = false;
    this.wrap = false;
  }

  override willUpdate(): void {
    const shift = glyphLabelShift(this.glyph ?? undefined);
    // Lines that fill the button have nowhere to slide to: they are set in what the glyph leaves instead.
    this.style.setProperty("--mc-label-shift", `${this.wrap ? 0 : shift}px`);
    this.style.setProperty(
      "--mc-label-inset",
      `${this.wrap && shift > 0 ? (this.glyph?.width ?? 0) + GLYPH_ROOM : 0}px`,
    );
  }

  override updated(changed: PropertyValues<this>): void {
    // The button fits its word when its own properties change, and the room the glyph takes is not one of them.
    if (this.wrap && changed.has("glyph")) this.renderRoot.querySelector<McButton>("mc-button")?.requestUpdate();
  }

  #press = (): void => {
    if (!this.button) return;
    this.dispatchEvent(
      new CustomEvent("mc-activate", { detail: { key: this.button.key }, bubbles: true, composed: true }),
    );
  };

  override render() {
    const b = this.button;
    if (!b) return nothing;
    const g = this.glyph;
    return html`<mc-button
        data-stop=${b.key}
        kind=${b.kind}
        ?display=${this.display}
        ?wrap=${this.wrap}
        .label=${b.label}
        ?selected=${b.selected ?? false}
        ?disabled=${b.disabled !== undefined}
        .reason=${b.disabled ?? ""}
        @mc-press=${this.#press}
      ></mc-button>
      ${g ? html`<mc-glyph-hint .glyph=${g}></mc-glyph-hint>` : nothing}`;
  }
}
