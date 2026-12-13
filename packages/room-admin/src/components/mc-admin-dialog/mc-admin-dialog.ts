import { McAdminDialog } from "./McAdminDialog.js";

export { McAdminDialog };

if (!customElements.get("mc-admin-dialog")) {
  customElements.define("mc-admin-dialog", McAdminDialog);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-dialog": McAdminDialog;
  }
}
