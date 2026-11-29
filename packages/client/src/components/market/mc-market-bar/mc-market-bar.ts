import { McMarketBar } from "./McMarketBar.js";

if (!customElements.get("mc-market-bar")) {
  customElements.define("mc-market-bar", McMarketBar);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-market-bar": McMarketBar;
  }
}
