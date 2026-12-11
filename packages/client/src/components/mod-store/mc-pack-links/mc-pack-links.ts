import { McPackLinks } from "./McPackLinks.js";

if (!customElements.get("mc-pack-links")) {
  customElements.define("mc-pack-links", McPackLinks);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-pack-links": McPackLinks;
  }
}

export { McPackLinks };
