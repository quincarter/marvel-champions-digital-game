import { BaseStyles } from "@mc/ui/panel";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import type { SignedIn } from "../../protocol/admin-protocol.js";
import { send, text } from "../../store/admin.store.js";
import { McAdminAccountStyles } from "./mc-admin-account.styles.js";

/**
 * # Admin account
 * Who is signed in, and the way out.
 *
 * @element mc-admin-account
 * @attr onink - On the ink side column.
 * @attr password - Offers to change your own password: on the account page, open to every admin.
 * @fires mc-admin-sign-out
 */
export class McAdminAccount extends LitElement {
  static override styles = [BaseStyles, McAdminAccountStyles];

  static override properties: PropertyDeclarations = {
    user: { attribute: false },
    onink: { type: Boolean, reflect: true },
    password: { type: Boolean },
  };

  declare user: SignedIn | null;
  declare onink: boolean;
  declare password: boolean;

  constructor() {
    super();
    this.user = null;
    this.onink = false;
    this.password = false;
  }

  #signOut = (): void => {
    this.dispatchEvent(new CustomEvent("mc-admin-sign-out", { bubbles: true, composed: true }));
  };

  #changePassword = (): void => send({ type: "ask", question: { kind: "own-password" } });

  override render() {
    return html`<p>${text.signedInAs(this.user?.name ?? "")}<span class="role">${this.user?.role ?? ""}</span></p>
      ${
        this.password
          ? html`<mc-button
              tabbable
              kind="secondary"
              .label=${text.admins.changePassword}
              @mc-press=${this.#changePassword}
            ></mc-button>`
          : nothing
      }
      <mc-button
        tabbable
        .kind=${this.onink ? "onInk" : "secondary"}
        .label=${text.signOut}
        @mc-press=${this.#signOut}
      ></mc-button>`;
  }
}

declare global {
  interface HTMLElementEventMap {
    "mc-admin-sign-out": CustomEvent<null>;
  }
}
