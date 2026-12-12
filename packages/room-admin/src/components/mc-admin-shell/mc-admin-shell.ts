import { McAdminShell } from "./McAdminShell.js";

export { McAdminShell };

if (!customElements.get("mc-admin-shell")) {
  customElements.define("mc-admin-shell", McAdminShell);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-shell": McAdminShell;
  }
}
