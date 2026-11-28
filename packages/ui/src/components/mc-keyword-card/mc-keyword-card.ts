import { McKeywordCard } from "./McKeywordCard.js";

if (!customElements.get("mc-keyword-card")) {
  customElements.define("mc-keyword-card", McKeywordCard);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-keyword-card": McKeywordCard;
  }
}

export { McKeywordCard };
