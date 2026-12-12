import { McAdminRoomsView } from "./McAdminRoomsView.js";

export { McAdminRoomsView };

if (!customElements.get("mc-admin-rooms-view")) {
  customElements.define("mc-admin-rooms-view", McAdminRoomsView);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-admin-rooms-view": McAdminRoomsView;
  }
}
