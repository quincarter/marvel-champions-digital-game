import { McAdminAccount } from "./McAdminAccount.js";

export { McAdminAccount };

if (!customElements.get("mc-admin-account")) {
  customElements.define("mc-admin-account", McAdminAccount);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-account": McAdminAccount;
  }
}
