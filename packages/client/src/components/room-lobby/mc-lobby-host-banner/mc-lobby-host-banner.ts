import { McLobbyHostBanner } from "./McLobbyHostBanner.js";

if (!customElements.get("mc-lobby-host-banner")) {
  customElements.define("mc-lobby-host-banner", McLobbyHostBanner);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-lobby-host-banner": McLobbyHostBanner;
  }
}
