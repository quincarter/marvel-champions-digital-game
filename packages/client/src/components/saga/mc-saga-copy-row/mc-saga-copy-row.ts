import { McSagaCopyRow } from "./McSagaCopyRow.js";

if (!customElements.get("mc-saga-copy-row")) {
  customElements.define("mc-saga-copy-row", McSagaCopyRow);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-saga-copy-row": McSagaCopyRow;
  }
}
