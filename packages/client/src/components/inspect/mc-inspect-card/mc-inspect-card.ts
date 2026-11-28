import { McInspectCard } from "./McInspectCard.js";

if (!customElements.get("mc-inspect-card")) {
  customElements.define("mc-inspect-card", McInspectCard);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-inspect-card": McInspectCard;
  }
}

export { McInspectCard };
