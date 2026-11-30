import { McDossierHeroSide } from "./McDossierHeroSide.js";

if (!customElements.get("mc-dossier-hero-side")) {
  customElements.define("mc-dossier-hero-side", McDossierHeroSide);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-dossier-hero-side": McDossierHeroSide;
  }
}
