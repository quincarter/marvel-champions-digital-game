import { McAdminInvitation } from "./McAdminInvitation.js";

export { McAdminInvitation };

if (!customElements.get("mc-admin-invitation")) {
  customElements.define("mc-admin-invitation", McAdminInvitation);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-invitation": McAdminInvitation;
  }
}
