import { BaseStyles, BlockStyles, InkTextStyles } from "@mc/ui/panel";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import type { InvitationView } from "../../protocol/admin-protocol.js";
import { text } from "../../store/admin.store.js";
import { McAdminInvitationStyles } from "./mc-admin-invitation.styles.js";

/**
 * # Admin invitation
 * What an owner sends their players, ready to copy.
 *
 * @element mc-admin-invitation
 */
export class McAdminInvitation extends LitElement {
  static override styles = [BaseStyles, BlockStyles, InkTextStyles, McAdminInvitationStyles];

  static override properties: PropertyDeclarations = {
    invitation: { attribute: false },
    copied: { state: true },
  };

  declare invitation: InvitationView;
  /** The message last copied: a newer one has not been. */
  declare copied: string;

  constructor() {
    super();
    this.copied = "";
  }

  #copy = async (): Promise<void> => {
    const { message } = this.invitation;
    try {
      await navigator.clipboard.writeText(message);
      this.copied = message;
    } catch {
      // Refused by the browser: one press on the message still selects it all.
    }
  };

  override render() {
    const { message, note } = this.invitation;
    const t = text.invite;
    return html`${note ? html`<p class="note">${note}</p>` : nothing}
      <pre>${message}</pre>
      ${
        // A browser gives a page the clipboard over HTTPS or on the server's own machine only.
        navigator.clipboard
          ? html`<div class="copy">
              <mc-button hug tabbable .label=${t.copy} @mc-press=${this.#copy}></mc-button>
              <p role="status">${this.copied === message ? t.copied : ""}</p>
            </div>`
          : nothing
      }`;
  }
}
