import { McOnlineLive } from "./McOnlineLive.js";

if (!customElements.get("mc-online-live")) {
  customElements.define("mc-online-live", McOnlineLive);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-online-live": McOnlineLive;
  }
}
