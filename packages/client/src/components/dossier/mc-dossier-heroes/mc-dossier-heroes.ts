import { McDossierHeroes } from "./McDossierHeroes.js";

if (!customElements.get("mc-dossier-heroes")) {
  customElements.define("mc-dossier-heroes", McDossierHeroes);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-dossier-heroes": McDossierHeroes;
  }
}
