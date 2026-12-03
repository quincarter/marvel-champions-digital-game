import { McStatsHistogram } from "./McStatsHistogram.js";

if (!customElements.get("mc-stats-histogram")) {
  customElements.define("mc-stats-histogram", McStatsHistogram);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-stats-histogram": McStatsHistogram;
  }
}

export { McStatsHistogram };
