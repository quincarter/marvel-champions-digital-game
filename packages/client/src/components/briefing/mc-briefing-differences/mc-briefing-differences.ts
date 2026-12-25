import { McBriefingDifferences } from "./McBriefingDifferences.js";

if (!customElements.get("mc-briefing-differences")) {
  customElements.define("mc-briefing-differences", McBriefingDifferences);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-briefing-differences": McBriefingDifferences;
  }
}
