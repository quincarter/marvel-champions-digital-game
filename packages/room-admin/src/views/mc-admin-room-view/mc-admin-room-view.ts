import { McAdminRoomView } from "./McAdminRoomView.js";

export { McAdminRoomView };

if (!customElements.get("mc-admin-room-view")) {
  customElements.define("mc-admin-room-view", McAdminRoomView);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-room-view": McAdminRoomView;
  }
}
