import { McStatsHistory } from "./McStatsHistory.js";

if (!customElements.get("mc-stats-history")) {
  customElements.define("mc-stats-history", McStatsHistory);
}

export { McStatsHistory };

declare global {
  interface HTMLElementTagNameMap {
    "mc-stats-history": McStatsHistory;
  }
}
