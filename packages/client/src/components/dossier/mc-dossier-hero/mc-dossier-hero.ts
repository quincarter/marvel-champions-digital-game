import { McDossierHero } from "./McDossierHero.js";

if (!customElements.get("mc-dossier-hero")) {
  customElements.define("mc-dossier-hero", McDossierHero);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-dossier-hero": McDossierHero;
  }
}
