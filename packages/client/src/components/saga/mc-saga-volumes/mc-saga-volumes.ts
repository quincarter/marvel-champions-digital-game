import { McSagaVolumes } from "./McSagaVolumes.js";

if (!customElements.get("mc-saga-volumes")) {
  customElements.define("mc-saga-volumes", McSagaVolumes);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-saga-volumes": McSagaVolumes;
  }
}
