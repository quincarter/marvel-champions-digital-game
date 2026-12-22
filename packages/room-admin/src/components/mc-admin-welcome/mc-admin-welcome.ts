import { McAdminWelcome } from "./McAdminWelcome.js";

export { McAdminWelcome };

if (!customElements.get("mc-admin-welcome")) {
  customElements.define("mc-admin-welcome", McAdminWelcome);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-welcome": McAdminWelcome;
  }
}
