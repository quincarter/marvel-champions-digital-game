import { McAdminSettingsForm } from "./McAdminSettingsForm.js";

export { McAdminSettingsForm };

if (!customElements.get("mc-admin-settings-form")) {
  customElements.define("mc-admin-settings-form", McAdminSettingsForm);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-settings-form": McAdminSettingsForm;
  }
}
