import { McAdminRoles } from "./McAdminRoles.js";

export { McAdminRoles };

if (!customElements.get("mc-admin-roles")) {
  customElements.define("mc-admin-roles", McAdminRoles);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-roles": McAdminRoles;
  }
}
