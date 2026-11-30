import { McFrozenOpen } from "./McFrozenOpen.js";

if (!customElements.get("mc-frozen-open")) {
  customElements.define("mc-frozen-open", McFrozenOpen);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-frozen-open": McFrozenOpen;
  }
}
