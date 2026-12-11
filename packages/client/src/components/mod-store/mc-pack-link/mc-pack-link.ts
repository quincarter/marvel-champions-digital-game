import { McPackLink } from "./McPackLink.js";

if (!customElements.get("mc-pack-link")) {
  customElements.define("mc-pack-link", McPackLink);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-pack-link": McPackLink;
  }
}

export { McPackLink };
