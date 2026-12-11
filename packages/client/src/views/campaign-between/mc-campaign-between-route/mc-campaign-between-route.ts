import { McCampaignBetweenRoute } from "./McCampaignBetweenRoute.js";

if (!customElements.get("mc-campaign-between-route"))
  customElements.define("mc-campaign-between-route", McCampaignBetweenRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-campaign-between-route": McCampaignBetweenRoute;
  }
}
