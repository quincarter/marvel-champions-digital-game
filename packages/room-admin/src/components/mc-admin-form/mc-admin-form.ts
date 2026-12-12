import { McAdminForm } from "./McAdminForm.js";

export { McAdminForm };

if (!customElements.get("mc-admin-form")) {
  customElements.define("mc-admin-form", McAdminForm);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-form": McAdminForm;
  }
}
