import { McLobbyCampaign } from "./McLobbyCampaign.js";

if (!customElements.get("mc-lobby-campaign")) {
  customElements.define("mc-lobby-campaign", McLobbyCampaign);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-lobby-campaign": McLobbyCampaign;
  }
}
