import { McAdminStorage } from "./McAdminStorage.js";

export { McAdminStorage };

if (!customElements.get("mc-admin-storage")) {
  customElements.define("mc-admin-storage", McAdminStorage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-storage": McAdminStorage;
  }
}
