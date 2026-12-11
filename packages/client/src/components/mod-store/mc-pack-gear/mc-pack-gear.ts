import { McPackGear } from "./McPackGear.js";

if (!customElements.get("mc-pack-gear")) {
  customElements.define("mc-pack-gear", McPackGear);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-pack-gear": McPackGear;
  }
}

export { McPackGear };
