import { McDossierSeat } from "./McDossierSeat.js";

if (!customElements.get("mc-dossier-seat")) {
  customElements.define("mc-dossier-seat", McDossierSeat);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-dossier-seat": McDossierSeat;
  }
}
