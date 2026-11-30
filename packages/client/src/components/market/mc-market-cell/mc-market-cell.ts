import { McMarketCell } from "./McMarketCell.js";

if (!customElements.get("mc-market-cell")) {
  customElements.define("mc-market-cell", McMarketCell);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-market-cell": McMarketCell;
  }
}
