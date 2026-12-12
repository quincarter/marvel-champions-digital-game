import { BaseStyles, BlockStyles, InkTextStyles } from "@mc/ui/panel";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { McAdminPanelStyles } from "./mc-admin-panel.styles.js";

/**
 * # Admin panel
 * A framed white section of a page, with the game's ruled heading when it has one.
 *
 * @element mc-admin-panel
 * @attr heading - The section's name, or none.
 * @attr note - A few words at the heading's end.
 * @slot - The content.
 * @slot end - A link at the heading's very end.
 */
export class McAdminPanel extends LitElement {
  static override styles = [BaseStyles, BlockStyles, InkTextStyles, McAdminPanelStyles];

  static override properties: PropertyDeclarations = {
    heading: { type: String },
    note: { type: String },
  };

  declare heading: string;
  declare note: string;

  constructor() {
    super();
    this.heading = "";
    this.note = "";
  }

  override render() {
    return html`<section aria-label=${this.heading || nothing}>
      ${
        this.heading
          ? html`<mc-section-heading
              role="heading"
              aria-level="2"
              aria-label=${this.heading}
              .label=${this.heading}
              .right=${this.note}
              ><slot name="end"></slot
            ></mc-section-heading>`
          : nothing
      }
      <slot></slot>
    </section>`;
  }
}
