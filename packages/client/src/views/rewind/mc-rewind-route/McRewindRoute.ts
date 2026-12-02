import { campaignRewindVisits } from "../../../scenes/campaign/rewind.js";
import { startRewindScreen } from "../../../scenes/campaign/rewind/screen.js";
import type { CampaignRewindData } from "../../../scenes/campaign/routes.js";
import { SCENES } from "../../../scenes/keys.js";
import { surface } from "../../../tokens.js";
import { cssOf } from "../../../ui/theme.js";
import { McCampaignRoute, type CampaignRouteConfig } from "../../campaign/mc-campaign-route/McCampaignRoute.js";

/**
 * # Rewind route
 * The campaign's Rewind as a routed page: `mc-rewind-page` on the void, run by `rewind/screen.ts` over the shared
 * campaign route (`McCampaignRoute`). `scenes/campaign/rewind.ts` is only the scene identity.
 *
 * @element mc-rewind-route
 */
export class McRewindRoute extends McCampaignRoute<"mc-rewind-page", CampaignRewindData> {
  protected override readonly campaign: CampaignRouteConfig<"mc-rewind-page", CampaignRewindData> = {
    sceneKey: SCENES.campaignRewind,
    visits: campaignRewindVisits,
    tag: "mc-rewind-page",
    background: cssOf(surface.void.hex),
    start: startRewindScreen,
  };
}

if (!customElements.get("mc-rewind-route")) customElements.define("mc-rewind-route", McRewindRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-rewind-route": McRewindRoute;
  }
}
