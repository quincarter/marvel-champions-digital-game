import { McMediaWhy } from "./McMediaWhy.js";

if (!customElements.get("mc-media-why")) customElements.define("mc-media-why", McMediaWhy);

declare global {
  interface HTMLElementTagNameMap {
    "mc-media-why": McMediaWhy;
  }
}

export { McMediaWhy };
