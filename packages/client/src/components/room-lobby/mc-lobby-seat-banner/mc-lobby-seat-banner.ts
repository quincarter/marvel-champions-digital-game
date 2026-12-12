import { McLobbySeatBanner } from "./McLobbySeatBanner.js";

if (!customElements.get("mc-lobby-seat-banner")) {
  customElements.define("mc-lobby-seat-banner", McLobbySeatBanner);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-lobby-seat-banner": McLobbySeatBanner;
  }
}
