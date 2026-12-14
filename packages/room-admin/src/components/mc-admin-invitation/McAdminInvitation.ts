import { BaseStyles, BlockStyles, InkTextStyles } from "@mc/ui/panel";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import type { InvitationView } from "../../protocol/admin-protocol.js";
import { McAdminInvitationStyles } from "./mc-admin-invitation.styles.js";

/**
 * # Admin invitation
 * What an owner sends their players, ready to copy.
 *
 * @element mc-admin-invitation
 */
export class McAdminInvitation extends LitElement {
  static override styles = [BaseStyles, BlockStyles, InkTextStyles, McAdminInvitationStyles];

  static override properties: PropertyDeclarations = { invitation: { attribute: false } };

  declare invitation: InvitationView;

  override render() {
    const { message, note } = this.invitation;
    return html`${note ? html`<p class="note">${note}</p>` : nothing}
      <mc-admin-copy-text .text=${message}></mc-admin-copy-text>`;
  }
}
