import { campaignBetweenVisits, type CampaignBetweenData } from "../../../scenes/campaign-between.js";
import { startCampaignBetweenScreen } from "../../../scenes/campaign-between/screen.js";
import { SCENES } from "../../../scenes/keys.js";
import { surface } from "../../../tokens.js";
import { cssOf } from "../../../ui/theme.js";
import { McCampaignRoute, type CampaignRouteConfig } from "../../campaign/mc-campaign-route/McCampaignRoute.js";

/**
 * # Between scenarios route
 * A guest's page between the scenarios of an online campaign as a routed page: `mc-campaign-between-page` on ink, run by
 * `campaign-between/screen.ts` over the shared campaign route (`McCampaignRoute`). `scenes/campaign-between.ts` is only the
 * scene identity.
 *
 * @element mc-campaign-between-route
 */
export class McCampaignBetweenRoute extends McCampaignRoute<"mc-campaign-between-page", CampaignBetweenData> {
  protected override readonly campaign: CampaignRouteConfig<"mc-campaign-between-page", CampaignBetweenData> = {
    sceneKey: SCENES.campaignBetween,
    visits: campaignBetweenVisits,
    tag: "mc-campaign-between-page",
    background: cssOf(surface.ink.hex),
    start: startCampaignBetweenScreen,
  };
}
