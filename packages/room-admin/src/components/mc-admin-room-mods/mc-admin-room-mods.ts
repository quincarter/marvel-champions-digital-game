import { McAdminRoomMods } from "./McAdminRoomMods.js";

export { McAdminRoomMods };

if (!customElements.get("mc-admin-room-mods")) {
  customElements.define("mc-admin-room-mods", McAdminRoomMods);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-room-mods": McAdminRoomMods;
  }
}
