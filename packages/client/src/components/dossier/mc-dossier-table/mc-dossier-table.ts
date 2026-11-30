import { McDossierTable } from "./McDossierTable.js";

if (!customElements.get("mc-dossier-table")) {
  customElements.define("mc-dossier-table", McDossierTable);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-dossier-table": McDossierTable;
  }
}
