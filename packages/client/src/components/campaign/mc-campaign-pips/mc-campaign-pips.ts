import { McCampaignPips } from "./McCampaignPips.js";

if (!customElements.get("mc-campaign-pips")) {
  customElements.define("mc-campaign-pips", McCampaignPips);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-campaign-pips": McCampaignPips;
  }
}
