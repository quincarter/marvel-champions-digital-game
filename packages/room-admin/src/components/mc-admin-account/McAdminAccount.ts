import { BaseStyles } from "@mc/ui/panel";
import { html, LitElement, type PropertyDeclarations } from "lit";
import type { SignedIn } from "../../protocol/admin-protocol.js";
import { text } from "../../store/admin.store.js";
import { McAdminAccountStyles } from "./mc-admin-account.styles.js";

/**
 * # Admin account
 * Who is signed in, and the way out.
 *
 * @element mc-admin-account
 * @attr onink - On the ink side column.
 * @fires mc-admin-sign-out
 */
export class McAdminAccount extends LitElement {
  static override styles = [BaseStyles, McAdminAccountStyles];

  static override properties: PropertyDeclarations = {
    user: { attribute: false },
    onink: { type: Boolean, reflect: true },
  };

  declare user: SignedIn | null;
  declare onink: boolean;

  constructor() {
    super();
    this.user = null;
    this.onink = false;
  }

  #signOut = (): void => {
    this.dispatchEvent(new CustomEvent("mc-admin-sign-out", { bubbles: true, composed: true }));
  };

  override render() {
    return html`<p>${text.signedInAs(this.user?.name ?? "")}<span class="role">${this.user?.role ?? ""}</span></p>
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
