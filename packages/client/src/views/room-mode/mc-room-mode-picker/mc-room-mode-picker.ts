import { McRoomModePicker } from "./McRoomModePicker.js";

if (!customElements.get("mc-room-mode-picker")) {
  customElements.define("mc-room-mode-picker", McRoomModePicker);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-room-mode-picker": McRoomModePicker;
  }
}
