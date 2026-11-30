import { McDossierWorld } from "./McDossierWorld.js";

if (!customElements.get("mc-dossier-world")) {
  customElements.define("mc-dossier-world", McDossierWorld);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-dossier-world": McDossierWorld;
  }
}
