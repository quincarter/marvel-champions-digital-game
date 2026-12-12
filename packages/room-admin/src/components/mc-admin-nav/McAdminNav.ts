import { BaseStyles, BlockStyles } from "@mc/ui/panel";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { McAdminNavStyles } from "./mc-admin-nav.styles.js";
import type { AdminNavItem } from "./mc-admin-nav.types.js";

/**
 * # Admin navigation
 * The panel's pages as links on the ink ground: a column at the side, or a `bar` along the foot of a phone.
 *
 * @element mc-admin-nav
 * @attr label - What the navigation is, for a screen reader.
 * @attr current - The key of the page shown.
 * @attr bar - One row of equal cells.
 */
export class McAdminNav extends LitElement {
  static override styles = [BaseStyles, BlockStyles, McAdminNavStyles];

  static override properties: PropertyDeclarations = {
    items: { attribute: false },
    label: { type: String },
    current: { type: String },
    bar: { type: Boolean, reflect: true },
  };

  declare items: readonly AdminNavItem[];
  declare label: string;
  declare current: string;
  declare bar: boolean;

  constructor() {
    super();
    this.items = [];
    this.label = "";
    this.current = "";
    this.bar = false;
  }

  override render() {
    return html`<nav aria-label=${this.label}>
      ${this.items.map(
        ({ key, label, href }) =>
          html`<a href=${href} aria-current=${key === this.current ? "page" : nothing}>${label}</a>`,
      )}
    </nav>`;
  }
}
