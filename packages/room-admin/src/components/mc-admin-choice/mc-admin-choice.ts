import { McAdminChoice } from "./McAdminChoice.js";

export { McAdminChoice };

if (!customElements.get("mc-admin-choice")) {
  customElements.define("mc-admin-choice", McAdminChoice);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-choice": McAdminChoice;
  }
}
