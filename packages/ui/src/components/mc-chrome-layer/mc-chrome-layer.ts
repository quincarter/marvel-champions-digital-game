import { McChromeLayer } from "./McChromeLayer.js";

if (!customElements.get("mc-chrome-layer")) {
  customElements.define("mc-chrome-layer", McChromeLayer);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-chrome-layer": McChromeLayer;
  }
}

export { McChromeLayer };
