import { campaignRunVisits } from "../../../scenes/campaign/run.js";
import { startRunScreen } from "../../../scenes/campaign/run/screen.js";
import type { CampaignRunData } from "../../../scenes/campaign/routes.js";
import { SCENES } from "../../../scenes/keys.js";
import { surface } from "../../../tokens.js";
import { cssOf } from "../../../ui/theme.js";
import { McCampaignRoute, type CampaignRouteConfig } from "../../campaign/mc-campaign-route/McCampaignRoute.js";

/**
 * # Run route
 * The campaign's Run (every issue in printed order) as a routed page: `mc-run-page` on paper, run by `run/screen.ts` over the
 * shared campaign route (`McCampaignRoute`). `scenes/campaign/run.ts` is only the scene identity.
 *
 * @element mc-run-route
 */
export class McRunRoute extends McCampaignRoute<"mc-run-page", CampaignRunData> {
  protected override readonly campaign: CampaignRouteConfig<"mc-run-page", CampaignRunData> = {
    sceneKey: SCENES.campaignRun,
    visits: campaignRunVisits,
    tag: "mc-run-page",
    background: cssOf(surface.paper.hex),
    start: startRunScreen,
  };
}

if (!customElements.get("mc-run-route")) customElements.define("mc-run-route", McRunRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-run-route": McRunRoute;
  }
}
