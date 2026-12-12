import { BaseStyles, InkTextStyles, TypographyStyles } from "@mc/ui/panel";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { McAdminGateStyles } from "./mc-admin-gate.styles.js";

/**
 * # Admin gate
 * The card in front of the panel: signing in, choosing a password, or a word about why it can't open.
 *
 * @element mc-admin-gate
 * @attr address - The address the panel was opened at.
 * @attr heading - The card's heading.
 * @attr intro - The line under it.
 * @slot - The form.
 */
export class McAdminGate extends LitElement {
  static override styles = [BaseStyles, InkTextStyles, TypographyStyles, McAdminGateStyles];

  static override properties: PropertyDeclarations = {
    address: { type: String },
    heading: { type: String },
    intro: { type: String },
  };

  declare address: string;
  declare heading: string;
  declare intro: string;

  constructor() {
    super();
    this.address = "";
    this.heading = "";
    this.intro = "";
  }

  override render() {
    return html`<main>
      <p class="host">${this.address}</p>
      <div>
        <h1 class="display">${this.heading}</h1>
        ${this.intro ? html`<p class="intro">${this.intro}</p>` : nothing}
      </div>
      <slot></slot>
    </main>`;
  }
}
