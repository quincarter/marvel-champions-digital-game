import { McEpicTableRow } from "./McEpicTableRow.js";

if (!customElements.get("mc-epic-table-row")) {
  customElements.define("mc-epic-table-row", McEpicTableRow);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-epic-table-row": McEpicTableRow;
  }
}
