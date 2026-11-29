import { McSagaRow } from "./McSagaRow.js";

if (!customElements.get("mc-saga-row")) {
  customElements.define("mc-saga-row", McSagaRow);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-saga-row": McSagaRow;
  }
}
