import { McAftermathColumn } from "./McAftermathColumn.js";

if (!customElements.get("mc-aftermath-column")) {
  customElements.define("mc-aftermath-column", McAftermathColumn);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-aftermath-column": McAftermathColumn;
  }
}
