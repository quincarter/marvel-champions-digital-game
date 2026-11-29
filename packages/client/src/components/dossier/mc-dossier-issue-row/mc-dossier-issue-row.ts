import { McDossierIssueRow } from "./McDossierIssueRow.js";

if (!customElements.get("mc-dossier-issue-row")) {
  customElements.define("mc-dossier-issue-row", McDossierIssueRow);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-dossier-issue-row": McDossierIssueRow;
  }
}
