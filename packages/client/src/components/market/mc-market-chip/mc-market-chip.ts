import { McMarketChip } from "./McMarketChip.js";

if (!customElements.get("mc-market-chip")) {
  customElements.define("mc-market-chip", McMarketChip);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-market-chip": McMarketChip;
  }
}
