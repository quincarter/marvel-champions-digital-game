import { McDossierStill } from "./McDossierStill.js";

if (!customElements.get("mc-dossier-still")) {
  customElements.define("mc-dossier-still", McDossierStill);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-dossier-still": McDossierStill;
  }
}
