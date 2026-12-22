import { McAdminAdminsView } from "./McAdminAdminsView.js";

export { McAdminAdminsView };

if (!customElements.get("mc-admin-admins-view")) {
  customElements.define("mc-admin-admins-view", McAdminAdminsView);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-admins-view": McAdminAdminsView;
  }
}
