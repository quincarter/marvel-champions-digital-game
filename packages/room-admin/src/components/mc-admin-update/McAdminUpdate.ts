import { BaseStyles, BlockStyles, InkTextStyles } from "@mc/ui/panel";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import type { UpdateView } from "../../protocol/admin-protocol.js";
import { PageLinkStyles } from "../../shared/page-link.styles.js";
import { McAdminUpdateStyles } from "./mc-admin-update.styles.js";

/**
 * # Admin update
 * Says that a newer version is out, with the command that updates the server and a link to what is new.
 *
 * @element mc-admin-update
 */
export class McAdminUpdate extends LitElement {
  static override styles = [BaseStyles, BlockStyles, InkTextStyles, PageLinkStyles, McAdminUpdateStyles];
  static override properties: PropertyDeclarations = { view: { attribute: false } };
  declare view: UpdateView;

  override render() {
    const { heading, detail, command, commandLabel, help, notes } = this.view;
    return html`<mc-admin-panel .heading=${heading}>
      <p>${detail} <a href=${notes.url} target="_blank" rel="noopener noreferrer">${notes.label}</a></p>
      ${
        command
          ? html`<mc-admin-copy-text .label=${commandLabel} .text=${command} .help=${help}></mc-admin-copy-text>`
          : help
            ? html`<p>${help}</p>`
            : nothing
      }
    </mc-admin-panel>`;
  }
}
