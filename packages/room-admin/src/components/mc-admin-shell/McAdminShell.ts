import { BaseStyles, InkTextStyles, TypographyStyles } from "@mc/ui/panel";
import { html, LitElement, type PropertyDeclarations } from "lit";
import { text } from "../../store/admin.store.js";
import "../mc-admin-nav/mc-admin-nav.js";
import type { AdminNavItem } from "../mc-admin-nav/mc-admin-nav.types.js";
import { McAdminShellStyles } from "./mc-admin-shell.styles.js";

/**
 * # Admin shell
 * What stays while pages change: the server's name and address, the navigation, who is signed in, and a line across the
 * page while the server isn't answering.
 *
 * @element mc-admin-shell
 * @attr server-name - The server's name.
 * @attr address - The address the panel was opened at.
 * @attr current - The key of the page shown.
 * @attr offline - The server isn't answering.
 * @slot - The page.
 * @slot account - Who is signed in, at the foot of the side column.
 */
export class McAdminShell extends LitElement {
  static override styles = [BaseStyles, InkTextStyles, TypographyStyles, McAdminShellStyles];

  static override properties: PropertyDeclarations = {
    serverName: { type: String, attribute: "server-name" },
    address: { type: String },
    items: { attribute: false },
    current: { type: String },
    offline: { type: Boolean, reflect: true },
  };

  declare serverName: string;
  declare address: string;
  declare items: readonly AdminNavItem[];
  declare current: string;
  declare offline: boolean;

  constructor() {
    super();
    this.serverName = "";
    this.address = "";
    this.items = [];
    this.current = "";
    this.offline = false;
  }

  /** Takes the reader to the start of a page just opened. */
  async focusMain(): Promise<void> {
    // Asked for as the panel opens, before its first drawing.
    await this.updateComplete;
    this.renderRoot.querySelector<HTMLElement>("main")?.focus({ preventScroll: true });
  }

  #skip = (event: Event): void => {
    event.preventDefault();
    this.focusMain();
  };

  override render() {
    const nav = (bar: boolean) => {
      const items = bar ? this.items.filter((item) => !item.inMore) : this.items;
      const under = bar && this.items.some((item) => item.inMore && item.key === this.current);
      return html`<mc-admin-nav
        .items=${items}
        .label=${text.nav.label}
        .current=${under ? "more" : this.current}
        .bar=${bar}
      ></mc-admin-nav>`;
    };
    return html`<a class="skip" href="#main" @click=${this.#skip}>${text.skip}</a>
      <header>
        <div class="sticky">
          <div>
            <p class="name display">${this.serverName}</p>
            <p class="host">${this.address}</p>
          </div>
          <div class="side">${nav(false)}</div>
          <div class="side"><slot name="account"></slot></div>
        </div>
      </header>
      <main id="main" tabindex="-1">
        <p class="offline" role="status">${this.offline ? text.offline : ""}</p>
        <slot></slot>
      </main>
      <div class="foot">${nav(true)}</div>`;
  }
}
