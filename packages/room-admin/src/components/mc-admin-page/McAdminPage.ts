import { BaseStyles, InkTextStyles, TypographyStyles } from "@mc/ui/panel";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { McAdminPageStyles } from "./mc-admin-page.styles.js";

/**
 * # Admin page
 * A page's heading, the line under it, and its sections one under another.
 *
 * @element mc-admin-page
 * @attr heading - The page's name.
 * @attr subtitle - The line under it.
 * @slot - The sections.
 * @slot actions - Beside the heading, or under it where there is no room.
 */
export class McAdminPage extends LitElement {
  static override styles = [BaseStyles, InkTextStyles, TypographyStyles, McAdminPageStyles];

  static override properties: PropertyDeclarations = {
    heading: { type: String },
    subtitle: { type: String },
  };

  declare heading: string;
  declare subtitle: string;

  constructor() {
    super();
    this.heading = "";
    this.subtitle = "";
  }

  /** Puts a reader at the heading, as a new page would. */
  override focus(): void {
    this.renderRoot.querySelector("h1")?.focus({ preventScroll: true });
  }

  override render() {
    return html`<header>
        <div class="words">
          <h1 class="display" tabindex="-1">${this.heading}</h1>
          ${this.subtitle ? html`<p>${this.subtitle}</p>` : nothing}
        </div>
        <slot name="actions"></slot>
      </header>
      <slot></slot>`;
  }
}
