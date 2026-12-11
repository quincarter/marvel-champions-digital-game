import { McCampaignBetweenPage } from "./McCampaignBetweenPage.js";

if (!customElements.get("mc-campaign-between-page"))
  customElements.define("mc-campaign-between-page", McCampaignBetweenPage);

declare global {
  interface HTMLElementTagNameMap {
    "mc-campaign-between-page": McCampaignBetweenPage;
  }
}
