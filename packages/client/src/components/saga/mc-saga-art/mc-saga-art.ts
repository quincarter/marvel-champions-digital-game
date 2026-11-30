import { McSagaArt } from "./McSagaArt.js";

if (!customElements.get("mc-saga-art")) {
  customElements.define("mc-saga-art", McSagaArt);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-saga-art": McSagaArt;
  }
}
