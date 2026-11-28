import { McOnlineJoin } from "./McOnlineJoin.js";

if (!customElements.get("mc-online-join")) {
  customElements.define("mc-online-join", McOnlineJoin);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-online-join": McOnlineJoin;
  }
}
