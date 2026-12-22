import { BaseStyles, InkTextStyles } from "@mc/ui/panel";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import type { RolesView } from "../../protocol/admin-protocol.js";
import { McAdminRolesStyles } from "./mc-admin-roles.styles.js";

/**
 * # Admin roles
 * What each role can do. A table that keeps its three columns at any width, unlike `mc-data-table`: a bare "Yes, No"
 * under an action would not say whose each is.
 *
 * @element mc-admin-roles
 */
export class McAdminRoles extends LitElement {
  static override styles = [BaseStyles, InkTextStyles, McAdminRolesStyles];

  static override properties: PropertyDeclarations = { view: { attribute: false } };

  declare view: RolesView;

  override render() {
    if (!this.view) return nothing;
    const { heading, columns, rows } = this.view;
    return html`<table aria-label=${heading}>
      <thead>
        <tr>
          ${columns.map((column) => html`<th scope="col">${column}</th>`)}
        </tr>
      </thead>
      <tbody>
        ${rows.map(
          ({ key, action, owner, moderator }) =>
            html`<tr data-key=${key}>
              <th scope="row">${action}</th>
              <td>${owner}</td>
              <td>${moderator}</td>
            </tr>`,
        )}
      </tbody>
    </table>`;
  }
}
