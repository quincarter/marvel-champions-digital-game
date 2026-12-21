import { McOnlineQuick } from "./McOnlineQuick.js";

if (!customElements.get("mc-online-quick")) {
  customElements.define("mc-online-quick", McOnlineQuick);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-online-quick": McOnlineQuick;
  }
}
