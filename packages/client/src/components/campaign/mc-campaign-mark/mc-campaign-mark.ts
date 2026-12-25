import { McCampaignMark } from "./McCampaignMark.js";

if (!customElements.get("mc-campaign-mark")) {
  customElements.define("mc-campaign-mark", McCampaignMark);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-campaign-mark": McCampaignMark;
  }
}
