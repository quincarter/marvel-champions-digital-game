import { McAdminSetupView } from "./McAdminSetupView.js";

export { McAdminSetupView };

if (!customElements.get("mc-admin-setup-view")) {
  customElements.define("mc-admin-setup-view", McAdminSetupView);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-setup-view": McAdminSetupView;
  }
}
