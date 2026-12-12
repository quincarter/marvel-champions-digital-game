import { McAdminChoosePasswordView } from "./McAdminChoosePasswordView.js";

export { McAdminChoosePasswordView };

if (!customElements.get("mc-admin-choose-password-view")) {
  customElements.define("mc-admin-choose-password-view", McAdminChoosePasswordView);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-choose-password-view": McAdminChoosePasswordView;
  }
}
