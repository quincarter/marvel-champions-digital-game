import { McModMoreLinks } from "./McModMoreLinks.js";

if (!customElements.get("mc-mod-more-links")) {
  customElements.define("mc-mod-more-links", McModMoreLinks);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-mod-more-links": McModMoreLinks;
  }
}

export { McModMoreLinks };
