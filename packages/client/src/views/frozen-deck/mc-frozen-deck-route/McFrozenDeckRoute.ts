import { campaignFrozenDeckVisits } from "../../../scenes/campaign/frozen-deck.js";
import { startFrozenDeckScreen } from "../../../scenes/campaign/frozen-deck/screen.js";
import type { CampaignFrozenDeckData } from "../../../scenes/campaign/routes.js";
import { SCENES } from "../../../scenes/keys.js";
import { surface } from "../../../tokens.js";
import { cssOf } from "../../../ui/theme.js";
import { McCampaignRoute, type CampaignRouteConfig } from "../../campaign/mc-campaign-route/McCampaignRoute.js";

/**
 * # Frozen deck route
 * The campaign's frozen-deck summary as a routed page: `mc-frozen-deck-page` on paper, run by `frozen-deck/screen.ts`
 * over the shared campaign route (`McCampaignRoute`). `scenes/campaign/frozen-deck.ts` is only the scene identity.
 *
 * @element mc-frozen-deck-route
 */
export class McFrozenDeckRoute extends McCampaignRoute<"mc-frozen-deck-page", CampaignFrozenDeckData> {
  protected override readonly campaign: CampaignRouteConfig<"mc-frozen-deck-page", CampaignFrozenDeckData> = {
    sceneKey: SCENES.campaignFrozenDeck,
    visits: campaignFrozenDeckVisits,
    tag: "mc-frozen-deck-page",
    background: cssOf(surface.paper.hex),
    start: startFrozenDeckScreen,
  };
}

if (!customElements.get("mc-frozen-deck-route")) customElements.define("mc-frozen-deck-route", McFrozenDeckRoute);

declare global {
  interface HTMLElementTagNameMap {
    "mc-frozen-deck-route": McFrozenDeckRoute;
  }
}
