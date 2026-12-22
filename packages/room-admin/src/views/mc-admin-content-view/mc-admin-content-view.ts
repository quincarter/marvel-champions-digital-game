import { McAdminContentView } from "./McAdminContentView.js";

export { McAdminContentView };

if (!customElements.get("mc-admin-content-view")) {
  customElements.define("mc-admin-content-view", McAdminContentView);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-content-view": McAdminContentView;
  }
}
