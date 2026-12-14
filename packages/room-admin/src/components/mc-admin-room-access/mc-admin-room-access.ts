import { McAdminRoomAccess } from "./McAdminRoomAccess.js";

export { McAdminRoomAccess };

if (!customElements.get("mc-admin-room-access")) {
  customElements.define("mc-admin-room-access", McAdminRoomAccess);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-room-access": McAdminRoomAccess;
  }
}
