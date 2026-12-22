import { McAccountData } from "./McAccountData.js";

if (!customElements.get("mc-account-data")) {
  customElements.define("mc-account-data", McAccountData);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-account-data": McAccountData;
  }
}
