import { McMarketPrompt } from "./McMarketPrompt.js";

if (!customElements.get("mc-market-prompt")) {
  customElements.define("mc-market-prompt", McMarketPrompt);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-market-prompt": McMarketPrompt;
  }
}
