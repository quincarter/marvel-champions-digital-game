import { tapped, ThemeStyles } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import "../../../components/inspect/mc-inspect-card/mc-inspect-card.js";
import "../../../components/inspect/mc-inspect-rules/mc-inspect-rules.js";
import "../../../components/inspect/mc-inspect-sheet/mc-inspect-sheet.js";
import { sayInspect } from "../../../components/inspect/shared/inspect-events.types.js";
import type { InspectPageInput } from "../../../components/inspect/shared/inspect.types.js";
import { McInspectPageStyles } from "./mc-inspect-page.styles.js";

/**
 * # Inspect (page) The whole Inspect overlay as one element that only composes: the scrim, then either the card panel
 * beside the ink Rules & state panel with the hint row under them (every form factor but a phone), or the bottom sheet
 * (a phone). The card's picture is an image in the card or sheet (`artArea`), so it shows over a routed page whose
 * canvas is hidden; the guide's strip, when one is up, is the canvas's, at `stripArea`. A tap on the scrim dismisses.
 * The scene mounts it in an overlay `DomRegion` (`dom/element-popup.ts`), sets `input` and listens for
 * `mc-inspect-page`.
 *
 * @element mc-inspect-page
 * @prop input - `InspectPageInput`.
 * @attr mode - panels | sheet (reflected from the input).
 * @fires mc-inspect-page - `InspectEventDetail`, from any part.
 */
export class McInspectPage extends LitElement {
  static override styles = [ThemeStyles, McInspectPageStyles];

  static override properties: PropertyDeclarations = {
    input: { attribute: false },
    mode: { type: String, reflect: true },
  };

  declare input: InspectPageInput | null;
  declare mode: "panels" | "sheet";

  constructor() {
    super();
    this.input = null;
    this.mode = "panels";
  }

  /** The picture's box, in whichever shape is up. */
  get artArea(): HTMLElement | null {
    const root = this.renderRoot;
    return root.querySelector("mc-inspect-card")?.artArea ?? root.querySelector("mc-inspect-sheet")?.artArea ?? null;
  }

  /** The text that scrolls: the sheet's body, or Rules & state's sections. */
  get scroller(): HTMLElement | null {
    const root = this.renderRoot;
    return root.querySelector("mc-inspect-sheet")?.scroller ?? root.querySelector("mc-inspect-rules")?.scroller ?? null;
  }

  /** Where the canvas draws the guide's strip, or null when none is up. */
  get stripArea(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".strip");
  }

  protected override willUpdate(): void {
    if (!this.input) return;
    this.mode = this.input.mode;
    this.style.setProperty("--strip", `${this.input.stripHeight}px`);
  }

  #hint(input: InspectPageInput) {
    const { lead, close, glyph } = input.hint;
    return html`<p class="hint">
      <span>${lead}</span>${
        glyph
          ? html`<span class="glyph"><mc-glyph-hint .glyph=${glyph}></mc-glyph-hint></span><span>${close}</span>`
          : nothing
      }
    </p>`;
  }

  override render() {
    const input = this.input;
    if (!input) return nothing;
    return html`<div class="scrim" ${tapped(() => sayInspect(this, { type: "dismiss" }))}></div>
      ${
        input.mode === "sheet" && input.sheet
          ? html`<div class="sheet-wrap">
              <mc-inspect-sheet .input=${input.sheet}></mc-inspect-sheet>
            </div>`
          : html`<div class="stage">
              <div class="pair">
                <mc-inspect-card .card=${input.card}></mc-inspect-card>
                ${input.rules ? html`<mc-inspect-rules .input=${input.rules}></mc-inspect-rules>` : nothing}
              </div>
              ${this.#hint(input)}
            </div>`
      }
      ${input.stripHeight > 0 ? html`<div class="strip"></div>` : nothing}`;
  }
}

if (!customElements.get("mc-inspect-page")) {
  customElements.define("mc-inspect-page", McInspectPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-inspect-page": McInspectPage;
  }
}
