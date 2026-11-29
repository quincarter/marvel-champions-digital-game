import { McSagaCta } from "./McSagaCta.js";

if (!customElements.get("mc-saga-cta")) {
  customElements.define("mc-saga-cta", McSagaCta);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-saga-cta": McSagaCta;
  }
}
