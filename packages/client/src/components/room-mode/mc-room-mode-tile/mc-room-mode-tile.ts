import { McRoomModeTile } from "./McRoomModeTile.js";

if (!customElements.get("mc-room-mode-tile")) {
  customElements.define("mc-room-mode-tile", McRoomModeTile);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-room-mode-tile": McRoomModeTile;
  }
}
