import { McDataTable } from "./McDataTable.js";

export { McDataTable };

if (!customElements.get("mc-data-table")) {
  customElements.define("mc-data-table", McDataTable);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-data-table": McDataTable;
  }
}
