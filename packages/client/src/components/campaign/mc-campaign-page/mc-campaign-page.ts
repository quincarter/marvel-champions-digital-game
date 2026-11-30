import { McCampaignPage } from "./McCampaignPage.js";

if (!customElements.get("mc-campaign-page")) {
  customElements.define("mc-campaign-page", McCampaignPage);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-campaign-page": McCampaignPage;
  }
}
