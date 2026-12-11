import { McAftermathRoom } from "./McAftermathRoom.js";

if (!customElements.get("mc-aftermath-room")) {
  customElements.define("mc-aftermath-room", McAftermathRoom);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-aftermath-room": McAftermathRoom;
  }
}
