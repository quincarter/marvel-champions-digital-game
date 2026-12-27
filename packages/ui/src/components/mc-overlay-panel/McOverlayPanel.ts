import { html, LitElement, type PropertyDeclarations } from "lit";
import "../mc-dialog/mc-dialog.js";
import { McOverlayPanelStyles } from "./mc-overlay-panel.styles.js";

/**
 * # Overlay panel
 * The frame the menu screens (Settings, Controls, Unlocks, Save data) have over the screen under them. As it comes
 * (Settings sets its own scrim and margin through the properties below, in `mc-settings-shell`): a 70% ink scrim, a
 * 16px margin all round and one ink panel with a 4px paper border, at most `max` px wide and centered. Put the screen's
 * bar and body in it; they stack top to bottom inside the border.
 *
 * It is not a modal of its own: it is an `mc-dialog` in its `panel` variant, so the screen has the dialog's accessible
 * modal contract (`role="dialog"` with `aria-modal`, named by `label`, focus moving in when it opens and back when it
 * closes, Tab wrapping inside it unless the host owns Tab, `mc-dialog-tab`). A tap on the scrim does nothing (the screen has
 * its own Back).
 *
 * @element mc-overlay-panel
 * @attr max - The panel's widest, px (640).
 * @attr label - The screen's accessible name (its title, already translated). Give it one: a dialog with no name is unnamed.
 * @slot - The panel's content.
 * @cssprop --mc-overlay-margin - The margin round the panel (16px; 0 fills the screen).
 * @cssprop --mc-overlay-max - The panel's widest, in place of `max` (100% for a panel that fills any screen).
 * @cssprop --mc-overlay-border - The paper border's width (4px).
 * @cssprop --mc-dialog-scrim - The scrim's strength as a percentage number (70).
 */
export class McOverlayPanel extends LitElement {
  static override styles = [McOverlayPanelStyles];

  static override properties: PropertyDeclarations = { max: { type: Number }, label: { type: String } };

  declare max: number;
  declare label: string;

  constructor() {
    super();
    this.max = 640;
    this.label = "";
  }

  override willUpdate(): void {
    this.style.setProperty("--panel-max", `${this.max}px`);
  }

  override render() {
    return html`<mc-dialog variant="panel" locked .width=${this.max} .label=${this.label}><slot></slot></mc-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-overlay-panel": McOverlayPanel;
  }
}
