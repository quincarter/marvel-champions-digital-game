import { McAdminSignInView } from "./McAdminSignInView.js";

export { McAdminSignInView };

if (!customElements.get("mc-admin-sign-in-view")) {
  customElements.define("mc-admin-sign-in-view", McAdminSignInView);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-sign-in-view": McAdminSignInView;
  }
}
