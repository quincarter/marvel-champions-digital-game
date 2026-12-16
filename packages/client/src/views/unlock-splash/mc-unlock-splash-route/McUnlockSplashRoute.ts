import { campaignUnlocksVisits } from "../../../scenes/campaign/unlocks.js";
import { startUnlocksScreen } from "../../../scenes/campaign/unlocks/screen.js";
import type { CampaignUnlocksData } from "../../../scenes/campaign/routes.js";
import { SCENES } from "../../../scenes/keys.js";
import { signal as palette } from "../../../tokens.js";
import { cssOf } from "../../../ui/theme.js";
import { McCampaignRoute, type CampaignRouteConfig } from "../../campaign/mc-campaign-route/McCampaignRoute.js";

/**
 * # Unlock splash route
 * The campaign unlock splash as a routed page: `mc-unlock-splash-page` on the caution colour, run by `unlocks/screen.ts` over the shared
 * campaign route (`McCampaignRoute`). `scenes/campaign/unlocks.ts` is only the scene identity. (Not `mc-unlocks-*`: those are Settings'
 * Unlocks sheet.)
 *
 * @element mc-unlock-splash-route
 */
export class McUnlockSplashRoute extends McCampaignRoute<"mc-unlock-splash-page", CampaignUnlocksData> {
  protected override readonly campaign: CampaignRouteConfig<"mc-unlock-splash-page", CampaignUnlocksData> = {
    sceneKey: SCENES.campaignUnlocks,
    visits: campaignUnlocksVisits,
    tag: "mc-unlock-splash-page",
    background: cssOf(palette.caution.hex),
    start: startUnlocksScreen,
  };
}

if (!customElements.get("mc-unlock-splash-route")) customElements.define("mc-unlock-splash-route", McUnlockSplashRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-unlock-splash-route": McUnlockSplashRoute;
  }
}
