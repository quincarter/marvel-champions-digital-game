import { McAdminPicture } from "./McAdminPicture.js";

export { McAdminPicture };

if (!customElements.get("mc-admin-picture")) {
  customElements.define("mc-admin-picture", McAdminPicture);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-picture": McAdminPicture;
  }
}
