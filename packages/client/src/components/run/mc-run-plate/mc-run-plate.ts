import { McRunPlate } from "./McRunPlate.js";

if (!customElements.get("mc-run-plate")) {
  customElements.define("mc-run-plate", McRunPlate);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-run-plate": McRunPlate;
  }
}
