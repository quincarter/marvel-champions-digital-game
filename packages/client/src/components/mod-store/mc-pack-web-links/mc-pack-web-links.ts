import { McPackWebLinks } from "./McPackWebLinks.js";

if (!customElements.get("mc-pack-web-links")) {
  customElements.define("mc-pack-web-links", McPackWebLinks);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-pack-web-links": McPackWebLinks;
  }
}

export { McPackWebLinks };
