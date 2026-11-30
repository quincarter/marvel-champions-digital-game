import { McMarketStall } from "./McMarketStall.js";

if (!customElements.get("mc-market-stall")) {
  customElements.define("mc-market-stall", McMarketStall);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-market-stall": McMarketStall;
  }
}
