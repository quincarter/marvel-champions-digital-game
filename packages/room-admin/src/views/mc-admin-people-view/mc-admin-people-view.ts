import { McAdminPeopleView } from "./McAdminPeopleView.js";

export { McAdminPeopleView };

if (!customElements.get("mc-admin-people-view")) {
  customElements.define("mc-admin-people-view", McAdminPeopleView);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-people-view": McAdminPeopleView;
  }
}
