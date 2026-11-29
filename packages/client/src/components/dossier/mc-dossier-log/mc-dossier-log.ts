import { McDossierLog } from "./McDossierLog.js";

if (!customElements.get("mc-dossier-log")) {
  customElements.define("mc-dossier-log", McDossierLog);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-dossier-log": McDossierLog;
  }
}
