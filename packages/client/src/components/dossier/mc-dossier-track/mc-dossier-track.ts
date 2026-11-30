import { McDossierTrack } from "./McDossierTrack.js";

if (!customElements.get("mc-dossier-track")) {
  customElements.define("mc-dossier-track", McDossierTrack);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-dossier-track": McDossierTrack;
  }
}
