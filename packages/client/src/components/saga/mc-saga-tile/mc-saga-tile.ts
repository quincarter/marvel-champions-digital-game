import { McSagaTile } from "./McSagaTile.js";

if (!customElements.get("mc-saga-tile")) {
  customElements.define("mc-saga-tile", McSagaTile);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-saga-tile": McSagaTile;
  }
}
