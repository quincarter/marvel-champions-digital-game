import { McOverlayPanel } from "./McOverlayPanel.js";

if (!customElements.get("mc-overlay-panel")) {
  customElements.define("mc-overlay-panel", McOverlayPanel);
}

export { McOverlayPanel };
