import { McMarketReceipt } from "./McMarketReceipt.js";

if (!customElements.get("mc-market-receipt")) {
  customElements.define("mc-market-receipt", McMarketReceipt);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-market-receipt": McMarketReceipt;
  }
}
