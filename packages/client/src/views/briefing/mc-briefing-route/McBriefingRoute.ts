import { campaignBriefingVisits } from "../../../scenes/campaign/briefing.js";
import { startBriefingScreen } from "../../../scenes/campaign/briefing/screen.js";
import type { CampaignBriefingData } from "../../../scenes/campaign/routes.js";
import { SCENES } from "../../../scenes/keys.js";
import { surface } from "../../../tokens.js";
import { cssOf } from "../../../ui/theme.js";
import { McCampaignRoute, type CampaignRouteConfig } from "../../campaign/mc-campaign-route/McCampaignRoute.js";

/**
 * # Briefing route
 * The campaign's Briefing as a routed page: `mc-briefing-page` on paper, run by `briefing/screen.ts` over the shared
 * campaign route (`McCampaignRoute`). `scenes/campaign/briefing.ts` is only the scene identity.
 *
 * @element mc-briefing-route
 */
export class McBriefingRoute extends McCampaignRoute<"mc-briefing-page", CampaignBriefingData> {
  protected override readonly campaign: CampaignRouteConfig<"mc-briefing-page", CampaignBriefingData> = {
    sceneKey: SCENES.campaignBriefing,
    visits: campaignBriefingVisits,
    tag: "mc-briefing-page",
    background: cssOf(surface.paper.hex),
    start: startBriefingScreen,
  };
}

if (!customElements.get("mc-briefing-route")) customElements.define("mc-briefing-route", McBriefingRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-briefing-route": McBriefingRoute;
  }
}
