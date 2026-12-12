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
 * @attr wide - Room for more than a short form: a step of the setup.
 * @slot - The form.
 * @slot top - In place of the address: where someone is in the setup.
 */
export class McAdminGate extends LitElement {
  static override styles = [BaseStyles, InkTextStyles, TypographyStyles, McAdminGateStyles];

  static override properties: PropertyDeclarations = {
    address: { type: String },
    heading: { type: String },
    intro: { type: String },
    wide: { type: Boolean, reflect: true },
  };

  declare address: string;
  declare heading: string;
  declare intro: string;
  declare wide: boolean;

  constructor() {
    super();
    this.address = "";
    this.heading = "";
    this.intro = "";
    this.wide = false;
  }

  /** Puts a reader at the heading, as a new page would. */
  override focus(): void {
    this.renderRoot.querySelector("h1")?.focus();
  }

  override render() {
    return html`<main>
      <slot name="top"><p class="host">${this.address}</p></slot>
      <div>
        <h1 class="display" tabindex="-1">${this.heading}</h1>
        ${this.intro ? html`<p class="intro">${this.intro}</p>` : nothing}
      </div>
      <slot></slot>
    </main>`;
  }
}
