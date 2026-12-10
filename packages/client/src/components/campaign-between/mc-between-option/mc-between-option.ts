import { McBetweenOption } from "./McBetweenOption.js";

if (!customElements.get("mc-between-option")) customElements.define("mc-between-option", McBetweenOption);

declare global {
  interface HTMLElementTagNameMap {
    "mc-between-option": McBetweenOption;
  }
}
