import { McRoomDeckPickerPage } from "./McRoomDeckPickerPage.js";

if (!customElements.get("mc-room-deck-picker-page")) {
  customElements.define("mc-room-deck-picker-page", McRoomDeckPickerPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-room-deck-picker-page": McRoomDeckPickerPage;
  }
}
