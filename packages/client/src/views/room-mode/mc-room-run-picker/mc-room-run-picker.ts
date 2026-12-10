import { McRoomRunPicker } from "./McRoomRunPicker.js";

if (!customElements.get("mc-room-run-picker")) {
  customElements.define("mc-room-run-picker", McRoomRunPicker);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-room-run-picker": McRoomRunPicker;
  }
}
