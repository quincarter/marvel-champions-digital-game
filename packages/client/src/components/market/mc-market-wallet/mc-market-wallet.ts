import { McMarketWallet } from "./McMarketWallet.js";

if (!customElements.get("mc-market-wallet")) {
  customElements.define("mc-market-wallet", McMarketWallet);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-market-wallet": McMarketWallet;
  }
}
