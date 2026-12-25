import { McMarketKeeper } from "./McMarketKeeper.js";

if (!customElements.get("mc-market-keeper")) {
  customElements.define("mc-market-keeper", McMarketKeeper);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-market-keeper": McMarketKeeper;
  }
}
