import { McBalancedOption } from "./McBalancedOption.js";

if (!customElements.get("mc-balanced-option")) {
  customElements.define("mc-balanced-option", McBalancedOption);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-balanced-option": McBalancedOption;
  }
}
