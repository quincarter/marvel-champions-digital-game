import { McPackFeature } from "./McPackFeature.js";

if (!customElements.get("mc-pack-feature")) {
  customElements.define("mc-pack-feature", McPackFeature);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-pack-feature": McPackFeature;
  }
}

export { McPackFeature };
