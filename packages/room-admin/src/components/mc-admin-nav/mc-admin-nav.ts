import { McAdminNav } from "./McAdminNav.js";

export { McAdminNav };

if (!customElements.get("mc-admin-nav")) {
  customElements.define("mc-admin-nav", McAdminNav);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-nav": McAdminNav;
  }
}
