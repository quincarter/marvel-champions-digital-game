import { McMissionCard } from "./McMissionCard.js";

if (!customElements.get("mc-mission-card")) customElements.define("mc-mission-card", McMissionCard);

declare global {
  interface HTMLElementTagNameMap {
    "mc-mission-card": McMissionCard;
  }
}

export { McMissionCard };
