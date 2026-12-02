import { campaignAftermathVisits } from "../../../scenes/campaign/aftermath.js";
import { startAftermathScreen } from "../../../scenes/campaign/aftermath/screen.js";
import type { CampaignAftermathData } from "../../../scenes/campaign/routes.js";
import { SCENES } from "../../../scenes/keys.js";
import { surface } from "../../../tokens.js";
import { cssOf } from "../../../ui/theme.js";
import { McCampaignRoute, type CampaignRouteConfig } from "../../campaign/mc-campaign-route/McCampaignRoute.js";

/**
 * # Aftermath route
 * The campaign Aftermath as a routed page: `mc-aftermath-page` on ink, run by `aftermath/screen.ts` over the shared campaign
 * route (`McCampaignRoute`). `scenes/campaign/aftermath.ts` is only the scene identity. The guided comic read is drawn as
 * DOM in the page's own stage (`aftermath/comic-stage.ts`).
 *
 * @element mc-aftermath-route
 */
export class McAftermathRoute extends McCampaignRoute<"mc-aftermath-page", CampaignAftermathData> {
  protected override readonly campaign: CampaignRouteConfig<"mc-aftermath-page", CampaignAftermathData> = {
    sceneKey: SCENES.campaignAftermath,
    visits: campaignAftermathVisits,
    tag: "mc-aftermath-page",
    background: cssOf(surface.ink.hex),
    start: startAftermathScreen,
  };
}

if (!customElements.get("mc-aftermath-route")) customElements.define("mc-aftermath-route", McAftermathRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-aftermath-route": McAftermathRoute;
  }
}
