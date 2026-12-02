import { campaignCoverVisits } from "../../../scenes/campaign/cover.js";
import { startCoverScreen } from "../../../scenes/campaign/cover/screen.js";
import type { CampaignCoverData } from "../../../scenes/campaign/routes.js";
import { SCENES } from "../../../scenes/keys.js";
import { surface } from "../../../tokens.js";
import { cssOf } from "../../../ui/theme.js";
import { McCampaignRoute, type CampaignRouteConfig } from "../../campaign/mc-campaign-route/McCampaignRoute.js";

/**
 * # Cover route
 * The campaign's Cover as a routed page: `mc-cover-page` on ink, run by `cover/screen.ts` over the shared campaign
 * route (`McCampaignRoute`). `scenes/campaign/cover.ts` is only the scene identity.
 *
 * @element mc-cover-route
 */
export class McCoverRoute extends McCampaignRoute<"mc-cover-page", CampaignCoverData> {
  protected override readonly campaign: CampaignRouteConfig<"mc-cover-page", CampaignCoverData> = {
    sceneKey: SCENES.campaignCover,
    visits: campaignCoverVisits,
    tag: "mc-cover-page",
    background: cssOf(surface.ink.hex),
    start: startCoverScreen,
  };
}

if (!customElements.get("mc-cover-route")) customElements.define("mc-cover-route", McCoverRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-cover-route": McCoverRoute;
  }
}
