import { McCampaignStatus } from "./McCampaignStatus.js";

if (!customElements.get("mc-campaign-status")) {
  customElements.define("mc-campaign-status", McCampaignStatus);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-campaign-status": McCampaignStatus;
  }
}
