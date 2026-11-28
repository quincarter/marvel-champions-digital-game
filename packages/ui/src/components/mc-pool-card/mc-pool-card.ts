import { McPoolCard } from "./McPoolCard.js";

if (!customElements.get("mc-pool-card")) customElements.define("mc-pool-card", McPoolCard);

declare global {
  interface HTMLElementTagNameMap {
    "mc-pool-card": McPoolCard;
  }
}

export { McPoolCard };
