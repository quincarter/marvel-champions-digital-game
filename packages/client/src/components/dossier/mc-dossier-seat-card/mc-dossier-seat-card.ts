import { McDossierSeatCard } from "./McDossierSeatCard.js";

if (!customElements.get("mc-dossier-seat-card")) {
  customElements.define("mc-dossier-seat-card", McDossierSeatCard);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-dossier-seat-card": McDossierSeatCard;
  }
}
