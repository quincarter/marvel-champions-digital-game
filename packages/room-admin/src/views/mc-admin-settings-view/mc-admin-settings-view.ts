import { McAdminSettingsView } from "./McAdminSettingsView.js";

export { McAdminSettingsView };

if (!customElements.get("mc-admin-settings-view")) {
  customElements.define("mc-admin-settings-view", McAdminSettingsView);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-settings-view": McAdminSettingsView;
  }
}
