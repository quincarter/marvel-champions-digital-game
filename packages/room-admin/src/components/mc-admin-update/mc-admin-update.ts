import { McAdminUpdate } from "./McAdminUpdate.js";

export { McAdminUpdate };

if (!customElements.get("mc-admin-update")) {
  customElements.define("mc-admin-update", McAdminUpdate);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-update": McAdminUpdate;
  }
}
