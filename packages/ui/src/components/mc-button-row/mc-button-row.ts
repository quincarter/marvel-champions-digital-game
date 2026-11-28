import { McButtonRow } from "./McButtonRow.js";

if (!customElements.get("mc-button-row")) {
  customElements.define("mc-button-row", McButtonRow);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-button-row": McButtonRow;
  }
}

export { McButtonRow };
