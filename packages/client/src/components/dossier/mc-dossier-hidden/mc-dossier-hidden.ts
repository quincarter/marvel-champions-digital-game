import { McDossierHidden } from "./McDossierHidden.js";

if (!customElements.get("mc-dossier-hidden")) {
  customElements.define("mc-dossier-hidden", McDossierHidden);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-dossier-hidden": McDossierHidden;
  }
}
