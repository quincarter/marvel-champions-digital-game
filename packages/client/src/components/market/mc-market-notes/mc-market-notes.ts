import { McMarketNotes } from "./McMarketNotes.js";

if (!customElements.get("mc-market-notes")) {
  customElements.define("mc-market-notes", McMarketNotes);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-market-notes": McMarketNotes;
  }
}
