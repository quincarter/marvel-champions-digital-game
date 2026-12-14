import { McAdminBranding } from "./McAdminBranding.js";

export { McAdminBranding };

if (!customElements.get("mc-admin-branding")) {
  customElements.define("mc-admin-branding", McAdminBranding);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-branding": McAdminBranding;
  }
}
