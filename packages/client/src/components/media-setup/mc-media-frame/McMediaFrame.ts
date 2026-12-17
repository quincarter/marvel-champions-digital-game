import { html, LitElement, type PropertyDeclarations } from "lit";
import { BaseStyles } from "@mc/ui";
import { McMediaFrameStyles } from "./mc-media-frame.styles.js";

/**
 * # Media setup frame
 * The ground every first-launch step stands on: the ink title bar, then the panel (full width on a phone, a boxed panel
 * on a tablet or desktop). The body scrolls where it does not fit; the foot never does.
 *
 * @element mc-media-frame
 * @attr wide - A wider panel (the What to download step).
 * @slot - The step's body.
 * @slot foot - The step's buttons.
 * @cssprop --mc-media-panel - The boxed panel's width (620px, 760px when `wide`).
 */
export class McMediaFrame extends LitElement {
  static override styles = [BaseStyles, McMediaFrameStyles];

  static override properties: PropertyDeclarations = {
    wide: { type: Boolean, reflect: true },
  };

  declare wide: boolean;

  constructor() {
    super();
    this.wide = false;
  }

  protected override updated(): void {
    this.style.setProperty("--mc-media-panel", this.wide ? "760px" : "620px");
  }

  override render() {
    return html`<div class="bar">MARVEL CHAMPIONS</div>
      <div class="panel">
        <div class="body"><slot></slot></div>
        <div class="foot"><slot name="foot"></slot></div>
      </div>`;
  }
}
