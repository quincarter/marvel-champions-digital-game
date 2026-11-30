import { McSagaHead } from "./McSagaHead.js";

if (!customElements.get("mc-saga-head")) {
  customElements.define("mc-saga-head", McSagaHead);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-saga-head": McSagaHead;
  }
}
