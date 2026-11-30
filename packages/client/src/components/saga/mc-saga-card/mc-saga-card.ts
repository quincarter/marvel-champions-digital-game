import { McSagaCard } from "./McSagaCard.js";

if (!customElements.get("mc-saga-card")) {
  customElements.define("mc-saga-card", McSagaCard);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-saga-card": McSagaCard;
  }
}
