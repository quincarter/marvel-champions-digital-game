import { McRoomHostNotice } from "./McRoomHostNotice.js";

if (!customElements.get("mc-room-host-notice")) {
  customElements.define("mc-room-host-notice", McRoomHostNotice);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-room-host-notice": McRoomHostNotice;
  }
}

export { McRoomHostNotice };
