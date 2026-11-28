import { McInspectHistory } from "./McInspectHistory.js";

if (!customElements.get("mc-inspect-history")) {
  customElements.define("mc-inspect-history", McInspectHistory);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-inspect-history": McInspectHistory;
  }
}

export { McInspectHistory };
