import { McRunMap } from "./McRunMap.js";

if (!customElements.get("mc-run-map")) {
  customElements.define("mc-run-map", McRunMap);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-run-map": McRunMap;
  }
}
