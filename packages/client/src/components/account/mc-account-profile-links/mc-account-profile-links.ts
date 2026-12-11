import { McAccountProfileLinks } from "./McAccountProfileLinks.js";

if (!customElements.get("mc-account-profile-links")) {
  customElements.define("mc-account-profile-links", McAccountProfileLinks);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-account-profile-links": McAccountProfileLinks;
  }
}
