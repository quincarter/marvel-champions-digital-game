import { McAdminOutsideAccess } from "./McAdminOutsideAccess.js";

export { McAdminOutsideAccess };

if (!customElements.get("mc-admin-outside-access")) {
  customElements.define("mc-admin-outside-access", McAdminOutsideAccess);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-outside-access": McAdminOutsideAccess;
  }
}
