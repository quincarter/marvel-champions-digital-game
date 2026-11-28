import { html, LitElement, type PropertyDeclarations } from "lit";
import { McOverlayPanelStyles } from "./mc-overlay-panel.styles.js";

/**
 * # Overlay panel
 * The frame the menu screens (Settings, Controls, Unlocks, Save data) have over the screen under them: a 70% ink scrim, a
 * 16px margin all round and one ink panel with a 4px paper border, at most `max` px wide and centered. Put the screen's
 * bar and body in it; they stack top to bottom inside the border.
 *
 * @element mc-overlay-panel
 * @attr max - The panel's widest, px (640).
 * @slot - The panel's content.
 * @cssprop --mc-dialog-scrim - The scrim's strength as a percentage number (70).
 */
export class McOverlayPanel extends LitElement {
  static override styles = [McOverlayPanelStyles];

  static override properties: PropertyDeclarations = { max: { type: Number } };

  declare max: number;

  constructor() {
    super();
    this.max = 640;
  }

  override willUpdate(): void {
    this.style.setProperty("--panel-max", `${this.max}px`);
  }

  override render() {
    return html`<div class="panel"><slot></slot></div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-overlay-panel": McOverlayPanel;
  }
}
