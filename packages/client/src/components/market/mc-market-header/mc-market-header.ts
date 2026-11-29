import { McMarketHeader } from "./McMarketHeader.js";

if (!customElements.get("mc-market-header")) {
  customElements.define("mc-market-header", McMarketHeader);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-market-header": McMarketHeader;
  }
}
