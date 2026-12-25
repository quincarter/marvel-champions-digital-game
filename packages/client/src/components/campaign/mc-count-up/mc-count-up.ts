import { McCountUp } from "./McCountUp.js";

if (!customElements.get("mc-count-up")) {
  customElements.define("mc-count-up", McCountUp);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-count-up": McCountUp;
  }
}
