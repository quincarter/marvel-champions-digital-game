import { campaignMarketVisits } from "../../../scenes/campaign/market.js";
import { startMarketScreen } from "../../../scenes/campaign/market/screen.js";
import type { CampaignMarketData } from "../../../scenes/campaign/routes.js";
import { SCENES } from "../../../scenes/keys.js";
import { surface } from "../../../tokens.js";
import { cssOf } from "../../../ui/theme.js";
import { McCampaignRoute, type CampaignRouteConfig } from "../../campaign/mc-campaign-route/McCampaignRoute.js";

/**
 * # Market route
 * The campaign's Market as a routed page: `mc-market-page` on paper, run by `market/screen.ts` over the shared campaign
 * route (`McCampaignRoute`). `scenes/campaign/market.ts` is only the scene identity.
 *
 * @element mc-market-route
 */
export class McMarketRoute extends McCampaignRoute<"mc-market-page", CampaignMarketData> {
  protected override readonly campaign: CampaignRouteConfig<"mc-market-page", CampaignMarketData> = {
    sceneKey: SCENES.campaignMarket,
    visits: campaignMarketVisits,
    tag: "mc-market-page",
    background: cssOf(surface.paper.hex),
    start: startMarketScreen,
  };
}

if (!customElements.get("mc-market-route")) customElements.define("mc-market-route", McMarketRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-market-route": McMarketRoute;
  }
}
