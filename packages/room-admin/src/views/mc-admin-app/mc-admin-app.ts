import { McAdminApp } from "./McAdminApp.js";

export { McAdminApp };

if (!customElements.get("mc-admin-app")) {
  customElements.define("mc-admin-app", McAdminApp);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-app": McAdminApp;
  }
}
