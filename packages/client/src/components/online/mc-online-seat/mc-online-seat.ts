import { McOnlineSeat } from "./McOnlineSeat.js";

if (!customElements.get("mc-online-seat")) {
  customElements.define("mc-online-seat", McOnlineSeat);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-online-seat": McOnlineSeat;
  }
}
