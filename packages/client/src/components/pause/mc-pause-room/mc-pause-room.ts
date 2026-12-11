import { McPauseRoom } from "./McPauseRoom.js";

if (!customElements.get("mc-pause-room")) {
  customElements.define("mc-pause-room", McPauseRoom);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-pause-room": McPauseRoom;
  }
}

export { McPauseRoom };
