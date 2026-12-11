import { McAccountDevices } from "./McAccountDevices.js";

if (!customElements.get("mc-account-devices")) {
  customElements.define("mc-account-devices", McAccountDevices);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-account-devices": McAccountDevices;
  }
}
