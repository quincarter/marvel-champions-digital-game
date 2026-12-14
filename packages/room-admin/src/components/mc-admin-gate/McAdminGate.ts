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
 * @attr logo - The address of the server's logo, shown above the heading; a logo that does not load is left out.
 * @attr background - The address of the server's background, shown behind the card; likewise.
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
    logo: { type: String },
    background: { type: String },
    failed: { state: true },
  };

  declare address: string;
  declare heading: string;
  declare intro: string;
  declare wide: boolean;
  declare logo: string;
  declare background: string;
  /** The addresses that did not load. */
  declare failed: ReadonlySet<string>;

  constructor() {
    super();
    this.address = "";
    this.heading = "";
    this.intro = "";
    this.wide = false;
    this.logo = "";
    this.background = "";
    this.failed = new Set();
  }

  #fail = (address: string): void => void (this.failed = new Set([...this.failed, address]));

  #picture(address: string, className: string) {
    return address === "" || this.failed.has(address)
      ? nothing
      : html`<img class=${className} src=${address} alt="" @error=${() => this.#fail(address)} />`;
  }

  /** Puts a reader at the heading, as a new page would. */
  override focus(): void {
    this.renderRoot.querySelector("h1")?.focus();
  }

  override render() {
    return html`${this.#picture(this.background, "backdrop")}${this.background && !this.failed.has(this.background) ? html`<div class="veil"></div>` : nothing}
      <main>
        <slot name="top"><p class="host">${this.address}</p></slot>
        <div>
          ${this.#picture(this.logo, "logo")}
          <h1 class="display" tabindex="-1">${this.heading}</h1>
          ${this.intro ? html`<p class="intro">${this.intro}</p>` : nothing}
        </div>
        <slot></slot>
      </main>`;
  }
}
