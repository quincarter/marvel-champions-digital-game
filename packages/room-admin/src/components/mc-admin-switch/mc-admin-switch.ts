import { McAdminSwitch } from "./McAdminSwitch.js";

export { McAdminSwitch };

if (!customElements.get("mc-admin-switch")) {
  customElements.define("mc-admin-switch", McAdminSwitch);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-switch": McAdminSwitch;
  }
}
