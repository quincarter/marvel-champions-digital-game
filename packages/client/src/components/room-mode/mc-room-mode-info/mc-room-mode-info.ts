import { McRoomModeInfo } from "./McRoomModeInfo.js";

if (!customElements.get("mc-room-mode-info")) {
  customElements.define("mc-room-mode-info", McRoomModeInfo);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-room-mode-info": McRoomModeInfo;
  }
}
