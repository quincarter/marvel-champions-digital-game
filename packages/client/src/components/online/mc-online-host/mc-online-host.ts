import { McOnlineHost } from "./McOnlineHost.js";

if (!customElements.get("mc-online-host")) {
  customElements.define("mc-online-host", McOnlineHost);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-online-host": McOnlineHost;
  }
}
