import { McStatsAssign } from "./McStatsAssign.js";

if (!customElements.get("mc-stats-assign")) customElements.define("mc-stats-assign", McStatsAssign);

declare global {
  interface HTMLElementTagNameMap {
    "mc-stats-assign": McStatsAssign;
  }
}
