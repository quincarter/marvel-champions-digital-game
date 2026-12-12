import { McAdminPage } from "./McAdminPage.js";

export { McAdminPage };

if (!customElements.get("mc-admin-page")) {
  customElements.define("mc-admin-page", McAdminPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-page": McAdminPage;
  }
}
