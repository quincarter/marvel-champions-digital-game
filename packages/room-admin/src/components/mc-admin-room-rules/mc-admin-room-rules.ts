import { McAdminRoomRules } from "./McAdminRoomRules.js";

export { McAdminRoomRules };

if (!customElements.get("mc-admin-room-rules")) {
  customElements.define("mc-admin-room-rules", McAdminRoomRules);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-room-rules": McAdminRoomRules;
  }
}
