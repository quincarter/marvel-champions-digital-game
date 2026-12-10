import { McRoomServerDialog } from "./McRoomServerDialog.js";

if (!customElements.get("mc-room-server-dialog")) {
  customElements.define("mc-room-server-dialog", McRoomServerDialog);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-room-server-dialog": McRoomServerDialog;
  }
}
