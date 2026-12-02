import { campaignDeckEditVisits } from "../../../scenes/campaign/deck-edit.js";
import { startDeckEditScreen } from "../../../scenes/campaign/deck-edit/screen.js";
import type { CampaignDeckEditData } from "../../../scenes/campaign/routes.js";
import { SCENES } from "../../../scenes/keys.js";
import { surface } from "../../../tokens.js";
import { cssOf } from "../../../ui/theme.js";
import { McCampaignRoute, type CampaignRouteConfig } from "../../campaign/mc-campaign-route/McCampaignRoute.js";

/**
 * # Deck edit route
 * The campaign's Deck edit step as a routed page: `mc-campaign-status-page` on paper, run by `deck-edit/screen.ts` over the
 * shared campaign route (`McCampaignRoute`). `scenes/campaign/deck-edit.ts` is only the scene identity.
 *
 * @element mc-deck-edit-route
 */
export class McDeckEditRoute extends McCampaignRoute<"mc-campaign-status-page", CampaignDeckEditData> {
  protected override readonly campaign: CampaignRouteConfig<"mc-campaign-status-page", CampaignDeckEditData> = {
    sceneKey: SCENES.campaignDeckEdit,
    visits: campaignDeckEditVisits,
    tag: "mc-campaign-status-page",
    background: cssOf(surface.paper.hex),
    start: startDeckEditScreen,
  };
}

if (!customElements.get("mc-deck-edit-route")) customElements.define("mc-deck-edit-route", McDeckEditRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-deck-edit-route": McDeckEditRoute;
  }
}
