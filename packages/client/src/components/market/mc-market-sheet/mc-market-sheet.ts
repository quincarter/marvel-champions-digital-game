import { McMarketSheet } from "./McMarketSheet.js";

if (!customElements.get("mc-market-sheet")) {
  customElements.define("mc-market-sheet", McMarketSheet);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-market-sheet": McMarketSheet;
  }
}
