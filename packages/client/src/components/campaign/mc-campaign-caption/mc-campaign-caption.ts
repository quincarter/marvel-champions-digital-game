import { McCampaignCaption } from "./McCampaignCaption.js";

if (!customElements.get("mc-campaign-caption")) {
  customElements.define("mc-campaign-caption", McCampaignCaption);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-campaign-caption": McCampaignCaption;
  }
}
