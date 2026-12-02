import { campaignBalancedVisits } from "../../../scenes/campaign/balanced.js";
import { startBalancedScreen } from "../../../scenes/campaign/balanced/screen.js";
import type { CampaignBalancedData } from "../../../scenes/campaign/routes.js";
import { SCENES } from "../../../scenes/keys.js";
import { surface } from "../../../tokens.js";
import { cssOf } from "../../../ui/theme.js";
import { McCampaignRoute, type CampaignRouteConfig } from "../../campaign/mc-campaign-route/McCampaignRoute.js";

/**
 * # Balanced route
 * The campaign's Balanced prompt as a routed page: `mc-balanced-page` on paper, run by `balanced/screen.ts` over the
 * shared campaign route (`McCampaignRoute`). `scenes/campaign/balanced.ts` is only the scene identity.
 *
 * @element mc-balanced-route
 */
export class McBalancedRoute extends McCampaignRoute<"mc-balanced-page", CampaignBalancedData> {
  protected override readonly campaign: CampaignRouteConfig<"mc-balanced-page", CampaignBalancedData> = {
    sceneKey: SCENES.campaignBalanced,
    visits: campaignBalancedVisits,
    tag: "mc-balanced-page",
    background: cssOf(surface.paper.hex),
    start: startBalancedScreen,
  };
}

if (!customElements.get("mc-balanced-route")) customElements.define("mc-balanced-route", McBalancedRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-balanced-route": McBalancedRoute;
  }
}
