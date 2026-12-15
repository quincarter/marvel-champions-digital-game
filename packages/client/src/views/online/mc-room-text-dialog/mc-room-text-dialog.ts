import { McRoomTextDialog } from "./McRoomTextDialog.js";

if (!customElements.get("mc-room-text-dialog")) {
  customElements.define("mc-room-text-dialog", McRoomTextDialog);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-room-text-dialog": McRoomTextDialog;
  }
}
