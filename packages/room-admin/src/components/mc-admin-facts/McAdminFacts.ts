import { BaseStyles, BlockStyles, InkTextStyles } from "@mc/ui/panel";
import { html, LitElement, type PropertyDeclarations } from "lit";
import { McAdminFactsStyles } from "./mc-admin-facts.styles.js";

/**
 * # Admin facts
 * Names and their values, one to a line.
 *
 * @element mc-admin-facts
 */
export class McAdminFacts extends LitElement {
  static override styles = [BaseStyles, BlockStyles, InkTextStyles, McAdminFactsStyles];

  static override properties: PropertyDeclarations = { facts: { attribute: false } };

  declare facts: readonly { readonly label: string; readonly value: string }[];

  constructor() {
    super();
    this.facts = [];
  }

  override render() {
    return html`<dl>
      ${this.facts.map(
        ({ label, value }) =>
          html`<dt>${label}</dt>
            <dd>${value}</dd>`,
      )}
    </dl>`;
  }
}
