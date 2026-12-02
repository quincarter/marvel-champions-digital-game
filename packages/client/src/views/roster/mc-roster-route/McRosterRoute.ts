import { campaignRosterVisits } from "../../../scenes/campaign/roster.js";
import { startRosterScreen } from "../../../scenes/campaign/roster/screen.js";
import type { CampaignRosterData } from "../../../scenes/campaign/routes.js";
import { SCENES } from "../../../scenes/keys.js";
import { surface } from "../../../tokens.js";
import { cssOf } from "../../../ui/theme.js";
import { McCampaignRoute, type CampaignRouteConfig } from "../../campaign/mc-campaign-route/McCampaignRoute.js";

/**
 * # Roster route
 * The campaign's Sign the roster screen as a routed page: `mc-roster-page` on paper, run by `roster/screen.ts` over the
 * shared campaign route (`McCampaignRoute`). `scenes/campaign/roster.ts` is only the scene identity.
 *
 * @element mc-roster-route
 */
export class McRosterRoute extends McCampaignRoute<"mc-roster-page", CampaignRosterData> {
  protected override readonly campaign: CampaignRouteConfig<"mc-roster-page", CampaignRosterData> = {
    sceneKey: SCENES.campaignRoster,
    visits: campaignRosterVisits,
    tag: "mc-roster-page",
    background: cssOf(surface.paper.hex),
    start: startRosterScreen,
  };
}

if (!customElements.get("mc-roster-route")) customElements.define("mc-roster-route", McRosterRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-roster-route": McRosterRoute;
  }
}
