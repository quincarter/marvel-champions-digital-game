import { campaignFinaleVisits } from "../../../scenes/campaign/finale.js";
import { startFinaleScreen } from "../../../scenes/campaign/finale/screen.js";
import type { CampaignFinaleData } from "../../../scenes/campaign/routes.js";
import { SCENES } from "../../../scenes/keys.js";
import { signal as palette } from "../../../tokens.js";
import { cssOf } from "../../../ui/theme.js";
import { McCampaignRoute, type CampaignRouteConfig } from "../../campaign/mc-campaign-route/McCampaignRoute.js";

/**
 * # Finale route
 * The campaign's Finale as a routed page: `mc-finale-page` on the caution colour, run by `finale/screen.ts` over the
 * shared campaign route (`McCampaignRoute`). `scenes/campaign/finale.ts` is only the scene identity.
 *
 * @element mc-finale-route
 */
export class McFinaleRoute extends McCampaignRoute<"mc-finale-page", CampaignFinaleData> {
  protected override readonly campaign: CampaignRouteConfig<"mc-finale-page", CampaignFinaleData> = {
    sceneKey: SCENES.campaignFinale,
    visits: campaignFinaleVisits,
    tag: "mc-finale-page",
    background: cssOf(palette.caution.hex),
    start: startFinaleScreen,
  };
}

if (!customElements.get("mc-finale-route")) customElements.define("mc-finale-route", McFinaleRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-finale-route": McFinaleRoute;
  }
}
