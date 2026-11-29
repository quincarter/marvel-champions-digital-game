import { McDossierIssues } from "./McDossierIssues.js";

if (!customElements.get("mc-dossier-issues")) {
  customElements.define("mc-dossier-issues", McDossierIssues);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-dossier-issues": McDossierIssues;
  }
}
