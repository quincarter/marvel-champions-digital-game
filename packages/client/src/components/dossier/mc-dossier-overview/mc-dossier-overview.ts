import { McDossierOverview } from "./McDossierOverview.js";

if (!customElements.get("mc-dossier-overview")) {
  customElements.define("mc-dossier-overview", McDossierOverview);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-dossier-overview": McDossierOverview;
  }
}
