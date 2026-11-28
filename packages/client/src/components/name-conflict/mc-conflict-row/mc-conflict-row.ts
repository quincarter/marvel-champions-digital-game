import { McConflictRow } from "./McConflictRow.js";

if (!customElements.get("mc-conflict-row")) {
  customElements.define("mc-conflict-row", McConflictRow);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-conflict-row": McConflictRow;
  }
}
